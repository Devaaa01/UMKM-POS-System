<?php

declare(strict_types=1);

// Checks that falling back to SQLite is reported. Run: php tests/db_fallback_test.php
require_once dirname(__DIR__) . '/config/Config.php';
require_once dirname(__DIR__) . '/config/Database.php';

$failures = 0;
function check(bool $ok, string $name): void
{
    echo ($ok ? 'PASS' : 'FAIL') . "  {$name}\n";
    $GLOBALS['failures'] += $ok ? 0 : 1;
}

$dbFile = tempnam(sys_get_temp_dir(), 'posdb');
$logFile = tempnam(sys_get_temp_dir(), 'poslog');
ini_set('log_errors', '1');
ini_set('error_log', $logFile);
putenv('DB_SQLITE_PATH=' . $dbFile);

// Port 1 refuses the connection, so MySQL is configured but unreachable
putenv('DB_CONNECTION=mysql');
putenv('DB_HOST=127.0.0.1');
putenv('DB_PORT=1');
$pdo = Database::getConnection();
check($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite', 'unreachable MySQL still serves from SQLite');
check(Database::isFallback(), 'unreachable MySQL is reported as fallback');
check(str_contains((string) file_get_contents($logFile), 'using SQLite instead'), 'the fallback is written to the server log');

$pdo = null;
Database::reset();
file_put_contents($logFile, '');
putenv('DB_CONNECTION=sqlite');
$pdo = Database::getConnection();
check(!Database::isFallback(), 'SQLite chosen on purpose is not a fallback');
check(!str_contains((string) file_get_contents($logFile), 'using SQLite instead'), 'and nothing is logged');

$pdo = null;
Database::reset();
@unlink($dbFile);
@unlink($logFile);

echo $failures === 0 ? "\nAll database fallback tests passed\n" : "\n{$failures} test(s) failed\n";
exit($failures === 0 ? 0 : 1);
