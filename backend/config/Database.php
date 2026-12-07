<?php

declare(strict_types=1);

require_once __DIR__ . '/Config.php';

class Database
{
    /** PRAGMA user_version of SQLite files whose times are stored in WIB. */
    private const SQLITE_LOCAL_TIME_VERSION = 1;

    private static ?PDO $instance = null;

    /** True when another database was configured but SQLite is serving the data. */
    private static bool $fallback = false;

    public static function getConnection(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        $connection = Config::get('DB_CONNECTION', 'mysql');
        $host = Config::get('DB_HOST', '127.0.0.1');
        $port = Config::get('DB_PORT', '3306');
        $database = Config::get('DB_NAME', 'pos_semesta');
        $user = Config::get('DB_USER', 'root');
        $pass = Config::get('DB_PASS', '');

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];

        if (strtolower($connection) === 'mysql' && extension_loaded('pdo_mysql')) {
            $mysql = null;
            try {
                $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $database);
                $mysql = new PDO($dsn, $user, $pass, $options);
            } catch (PDOException $e) {
                error_log('MySQL connection failed, using SQLite instead: ' . $e->getMessage());
            }
            if ($mysql !== null) {
                // NOW(), CURDATE() and TIMESTAMP columns in the warung's local time (WIB)
                $mysql->exec("SET time_zone = '" . Config::utcOffset() . "'");
                self::ensureSchema($mysql);
                self::$instance = $mysql;
                return self::$instance;
            }
        } elseif (strtolower($connection) === 'mysql') {
            error_log('PHP extension pdo_mysql is not loaded, using SQLite instead');
        }

        // SQLite connection & bootstrap
        self::$fallback = strtolower($connection) !== 'sqlite';
        $sqliteDir = dirname(__DIR__) . '/database';
        if (!is_dir($sqliteDir)) {
            mkdir($sqliteDir, 0755, true);
        }

        // DB_SQLITE_PATH lets the automated tests use a temporary database file
        $sqlitePath = Config::get('DB_SQLITE_PATH', $sqliteDir . '/pos.sqlite');
        $isNew = !file_exists($sqlitePath) || filesize($sqlitePath) === 0;

        $pdo = new PDO('sqlite:' . $sqlitePath, null, null, $options);
        $pdo->exec('PRAGMA foreign_keys = ON;');
        if (method_exists($pdo, 'createFunction')) {
            $pdo->createFunction('CURDATE', static fn() => date('Y-m-d'));
            $pdo->createFunction('NOW', static fn() => date('Y-m-d H:i:s'));
        } elseif (method_exists($pdo, 'sqliteCreateFunction')) {
            @$pdo->sqliteCreateFunction('CURDATE', static fn() => date('Y-m-d'));
            @$pdo->sqliteCreateFunction('NOW', static fn() => date('Y-m-d H:i:s'));
        }

        if ($isNew || !self::hasTables($pdo)) {
            self::bootstrapSqlite($pdo, $sqliteDir);
            $pdo->exec('PRAGMA user_version = ' . self::SQLITE_LOCAL_TIME_VERSION);
        }

        self::ensureSchema($pdo);
        self::migrateSqliteTimesToLocal($pdo);
        self::$instance = $pdo;
        return self::$instance;
    }

    /**
     * Lightweight migration for the "pay later" (open bill) flow.
     * Databases created before this feature lack orders.payment_status and
     * transactions.order_id, so add them on the fly when missing.
     * Existing orders were always paid at creation, hence the 'paid' default.
     */
    private static function ensureSchema(PDO $pdo): void
    {
        $columns = [
            ['orders', 'payment_status', "VARCHAR(20) DEFAULT 'paid'"],
            ['transactions', 'order_id', 'VARCHAR(50) NULL'],
        ];

        foreach ($columns as [$table, $column, $definition]) {
            if (!self::canQuery($pdo, "SELECT 1 FROM {$table} LIMIT 0")) {
                continue; // Table not created yet (schema not imported)
            }
            if (!self::canQuery($pdo, "SELECT {$column} FROM {$table} LIMIT 0")) {
                $pdo->exec("ALTER TABLE {$table} ADD COLUMN {$column} {$definition}");
            }
        }
    }

    /**
     * SQLite has no time zone setting: CURRENT_TIMESTAMP is always UTC, so
     * older SQLite files hold order and payment times 7 hours behind WIB.
     * The app now writes WIB times itself; shift the old rows once to match.
     */
    private static function migrateSqliteTimesToLocal(PDO $pdo): void
    {
        $version = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
        if ($version >= self::SQLITE_LOCAL_TIME_VERSION) {
            return;
        }

        $targets = [];
        foreach (['orders' => ['created_at', 'completed_at'], 'transactions' => ['created_at', 'voided_at']] as $table => $columns) {
            foreach ($columns as $column) {
                if (self::canQuery($pdo, "SELECT {$column} FROM {$table} LIMIT 0")) {
                    $targets[] = [$table, $column];
                }
            }
        }

        $shift = sprintf("'%+d seconds'", Config::utcOffsetSeconds());
        $pdo->beginTransaction();
        try {
            foreach ($targets as [$table, $column]) {
                $pdo->exec("UPDATE {$table} SET {$column} = datetime({$column}, {$shift}) WHERE datetime({$column}) IS NOT NULL");
            }
            $pdo->exec('PRAGMA user_version = ' . self::SQLITE_LOCAL_TIME_VERSION);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    private static function canQuery(PDO $pdo, string $sql): bool
    {
        try {
            $stmt = $pdo->query($sql);
            if ($stmt !== false) {
                $stmt->closeCursor();
            }
            return true;
        } catch (PDOException $e) {
            return false;
        }
    }

    public static function reset(): void
    {
        self::$instance = null;
        self::$fallback = false;
    }

    public static function isFallback(): bool
    {
        return self::$fallback;
    }

    private static function hasTables(PDO $pdo): bool
    {
        try {
            $stmt = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='users'");
            return $stmt !== false && $stmt->fetch() !== false;
        } catch (PDOException $e) {
            return false;
        }
    }

    private static function bootstrapSqlite(PDO $pdo, string $databaseDir): void
    {
        $schemaPath = $databaseDir . '/schema.sql';
        $seedPath = $databaseDir . '/seed.sql';

        if (file_exists($schemaPath)) {
            $schema = (string) file_get_contents($schemaPath);
            $schema = preg_replace('/ENGINE=[^;]+;/i', ';', $schema) ?? $schema;
            $schema = preg_replace('/INT\s+AUTO_INCREMENT\s+PRIMARY\s+KEY/i', 'INTEGER PRIMARY KEY AUTOINCREMENT', $schema) ?? $schema;
            $schema = preg_replace('/ON\s+UPDATE\s+CURRENT_TIMESTAMP/i', '', $schema) ?? $schema;
            $pdo->exec($schema);
        }

        if (file_exists($seedPath)) {
            $seed = self::sqliteDates((string) file_get_contents($seedPath));
            $pdo->exec($seed);
        }
    }

    /**
     * seed.sql is written for MySQL. Rewrite its date arithmetic, such as
     * DATE_ADD(CURDATE(), INTERVAL 10 HOUR) + INTERVAL 15 MINUTE,
     * into SQLite's datetime(CURDATE(), '+10 hours', '+15 minutes').
     */
    private static function sqliteDates(string $sql): string
    {
        $interval = '\s*INTERVAL\s+(\d+)\s+(SECOND|MINUTE|HOUR|DAY)';
        $pattern = '/DATE_ADD\(\s*(CURDATE\(\)|NOW\(\))\s*,' . $interval . '\s*\)(?:\s*\+' . $interval . ')?/i';

        return preg_replace_callback(
            $pattern,
            static function (array $m): string {
                $modifiers = ["'+{$m[2]} " . strtolower($m[3]) . "s'"];
                if (($m[4] ?? '') !== '') {
                    $modifiers[] = "'+{$m[4]} " . strtolower($m[5]) . "s'";
                }
                return 'datetime(' . strtoupper($m[1]) . ', ' . implode(', ', $modifiers) . ')';
            },
            $sql
        ) ?? $sql;
    }
}
