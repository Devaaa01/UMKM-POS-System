<?php

declare(strict_types=1);

class Database
{
    private static ?PDO $instance = null;

    public static function getConnection(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        $connection = self::getConfig('DB_CONNECTION', 'mysql');
        $host = self::getConfig('DB_HOST', '127.0.0.1');
        $port = self::getConfig('DB_PORT', '3306');
        $database = self::getConfig('DB_NAME', 'pos_semesta');
        $user = self::getConfig('DB_USER', 'root');
        $pass = self::getConfig('DB_PASS', '');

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
                // Graceful fallback to SQLite
            }
            if ($mysql !== null) {
                self::ensureSchema($mysql);
                self::$instance = $mysql;
                return self::$instance;
            }
        }

        // SQLite connection & bootstrap
        $sqliteDir = dirname(__DIR__) . '/database';
        if (!is_dir($sqliteDir)) {
            mkdir($sqliteDir, 0755, true);
        }

        $sqlitePath = $sqliteDir . '/pos.sqlite';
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
        }

        self::ensureSchema($pdo);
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
    }

    private static function getConfig(string $key, string $default = ''): string
    {
        if (defined($key)) {
            return (string) constant($key);
        }
        $env = getenv($key);
        if ($env !== false && $env !== '') {
            return (string) $env;
        }
        if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
            return (string) $_ENV[$key];
        }
        return $default;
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
            $seed = (string) file_get_contents($seedPath);
            $pdo->exec($seed);
        }
    }
}
