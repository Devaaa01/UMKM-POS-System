<?php

/**
 * Tests for the AI endpoints (/api/ai/*), the login check, and WIB times.
 *
 * Self-contained: starts its own backend on a temporary SQLite database and a
 * stand-in AI service (tests/fixtures/mock_ai_service.php), so it needs no
 * Python, no Gemini key, and leaves backend/database/pos.sqlite untouched.
 *
 * Run from the project folder:  php backend/tests/ai_test.php
 */

declare(strict_types=1);

error_reporting(E_ALL & ~E_DEPRECATED);
date_default_timezone_set('Asia/Jakarta');

const INTERNAL_KEY = 'kunci-tes-ai';
const ALLOWED_SUMMARY_KEYS = ['period', 'timezone', 'kpi', 'previous_kpi', 'top_menu', 'peak_hours', 'by_channel', 'low_stock'];
const KPI_KEYS = ['total_omset', 'order_count', 'portions_sold', 'avg_order', 'void_count'];
const CHANNELS = ['dine_in', 'takeaway', 'whatsapp', 'grabfood', 'shopeefood', 'gofood'];

echo "=================================================================\n";
echo " POS AYAM CABE IJO SEMESTA - AI ENDPOINT TEST SUITE\n";
echo "=================================================================\n\n";

$backendDir = dirname(__DIR__);
$tmpDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pos-ai-test-' . bin2hex(random_bytes(4));
mkdir($tmpDir);
$dbPath = $tmpDir . DIRECTORY_SEPARATOR . 'pos.sqlite';
$controlFile = $tmpDir . DIRECTORY_SEPARATOR . 'mock-control.json';
$logFile = $tmpDir . DIRECTORY_SEPARATOR . 'mock-log.json';
$servers = [];

function freePort(): int
{
    $socket = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
    if ($socket === false) {
        throw new RuntimeException("No free port: {$errstr}");
    }
    $name = (string) stream_socket_get_name($socket, false);
    fclose($socket);
    return (int) substr((string) strrchr($name, ':'), 1);
}

/** Starts `php -S` with extra environment variables and waits until it accepts connections. */
function startServer(int $port, array $args, array $env): void
{
    global $servers;
    $null = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';
    $phpArgs = [];
    if (getenv('AI_TEST_DISABLE_CURL') === '1') {
        $phpArgs = ['-d', 'disable_functions=curl_init']; // exercise the no-curl code path
    }
    $command = array_merge([PHP_BINARY], $phpArgs, ['-S', "127.0.0.1:{$port}"], $args);
    $process = proc_open(
        $command,
        [0 => ['file', $null, 'r'], 1 => ['file', $null, 'w'], 2 => ['file', $null, 'w']],
        $pipes,
        null,
        array_merge(getenv(), $env)
    );
    if (!is_resource($process)) {
        throw new RuntimeException("Could not start server on port {$port}");
    }
    $servers[] = $process;

    for ($i = 0; $i < 50; $i++) {
        usleep(100000);
        $connection = @fsockopen('127.0.0.1', $port, $errno, $errstr, 0.3);
        if ($connection) {
            fclose($connection);
            return;
        }
    }
    throw new RuntimeException("Server on port {$port} did not start");
}

function stopServers(): void
{
    global $servers;
    foreach ($servers as $process) {
        proc_terminate($process);
        proc_close($process);
    }
    $servers = [];
}

function api(string $method, string $url, ?array $body = null, ?string $token = null): array
{
    $headers = ['Content-Type: application/json', 'Accept: application/json'];
    if ($token !== null) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }
    $context = stream_context_create(['http' => [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'content' => $body === null ? '' : (string) json_encode($body),
        'ignore_errors' => true,
        'timeout' => 20,
    ]]);
    $stream = @fopen($url, 'r', false, $context);
    if ($stream === false) {
        return ['status' => 0, 'data' => null, 'raw' => ''];
    }
    $responseHeaders = stream_get_meta_data($stream)['wrapper_data'] ?? [];
    $raw = (string) stream_get_contents($stream);
    fclose($stream);
    $status = 0;
    foreach (is_array($responseHeaders) ? $responseHeaders : [] as $line) {
        if (is_string($line) && preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m) === 1) {
            $status = (int) $m[1];
        }
    }
    return ['status' => $status, 'data' => json_decode($raw, true), 'raw' => $raw];
}

function mockMode(array $control): void
{
    global $controlFile;
    file_put_contents($controlFile, json_encode($control));
}

function mockRequests(): array
{
    global $logFile;
    $log = json_decode((string) @file_get_contents($logFile), true);
    return is_array($log) ? $log : [];
}

function lastMockRequest(): array
{
    $log = mockRequests();
    return $log === [] ? [] : $log[count($log) - 1];
}

$total = 0;
$passed = 0;
$failed = 0;

function check(string $name, bool $ok, string $detail = ''): void
{
    global $total, $passed, $failed;
    $total++;
    if ($ok) {
        $passed++;
        echo "  [PASS] {$name}\n";
    } else {
        $failed++;
        echo "  [FAIL] {$name}" . ($detail !== '' ? " - {$detail}" : '') . "\n";
    }
}

/** Problems in a SalesSummary payload, checked against ai-service/app/schemas.py. */
function summaryProblems(array $summary): array
{
    $problems = [];
    foreach (array_keys($summary) as $key) {
        if (!in_array($key, ALLOWED_SUMMARY_KEYS, true)) {
            $problems[] = "unknown field {$key}";
        }
    }
    foreach (['period', 'kpi', 'top_menu', 'peak_hours'] as $key) {
        if (!array_key_exists($key, $summary)) {
            $problems[] = "missing {$key}";
        }
    }
    foreach (['kpi', 'previous_kpi'] as $kpiKey) {
        if (!isset($summary[$kpiKey])) {
            continue;
        }
        if (array_keys($summary[$kpiKey]) !== KPI_KEYS) {
            $problems[] = "{$kpiKey} fields " . implode(',', array_keys($summary[$kpiKey]));
        }
        foreach ($summary[$kpiKey] as $name => $value) {
            if (!is_int($value) || $value < 0) {
                $problems[] = "{$kpiKey}.{$name} is not a non-negative integer";
            }
        }
    }
    $topMenu = $summary['top_menu'] ?? [];
    if (count($topMenu) > 10) {
        $problems[] = 'top_menu has more than 10 items';
    }
    $previousQty = PHP_INT_MAX;
    foreach ($topMenu as $item) {
        if (array_keys($item) !== ['name', 'qty', 'revenue'] || $item['name'] === '' || !is_int($item['qty']) || !is_int($item['revenue'])) {
            $problems[] = 'bad top_menu item ' . json_encode($item);
        } elseif ($item['qty'] > $previousQty) {
            $problems[] = 'top_menu is not sorted by qty';
        } else {
            $previousQty = $item['qty'];
        }
    }
    $previousHour = -1;
    foreach ($summary['peak_hours'] ?? [] as $hour) {
        if (array_keys($hour) !== ['hour', 'orders'] || !is_int($hour['hour']) || $hour['hour'] < 0 || $hour['hour'] > 23 || !is_int($hour['orders']) || $hour['orders'] < 0) {
            $problems[] = 'bad peak_hours item ' . json_encode($hour);
        } elseif ($hour['hour'] <= $previousHour) {
            $problems[] = 'peak_hours not in ascending hour order';
        } else {
            $previousHour = $hour['hour'];
        }
    }
    foreach ($summary['by_channel'] ?? [] as $channel) {
        if (array_keys($channel) !== ['channel', 'orders', 'revenue'] || !in_array($channel['channel'], CHANNELS, true)) {
            $problems[] = 'bad by_channel item ' . json_encode($channel);
        }
    }
    $lowStock = $summary['low_stock'] ?? [];
    if (count($lowStock) > 20) {
        $problems[] = 'low_stock has more than 20 items';
    }
    foreach ($lowStock as $item) {
        if (array_keys($item) !== ['name', 'stock', 'min_stock'] || $item['stock'] > $item['min_stock'] || $item['min_stock'] < 0) {
            $problems[] = 'bad low_stock item ' . json_encode($item);
        }
    }
    return $problems;
}

try {
    // ---------------------------------------------------------------
    // Start: stand-in AI service + backend on a temporary database
    // ---------------------------------------------------------------
    $mockPort = freePort();
    startServer($mockPort, [__DIR__ . DIRECTORY_SEPARATOR . 'fixtures' . DIRECTORY_SEPARATOR . 'mock_ai_service.php'], [
        'MOCK_AI_CONTROL' => $controlFile,
        'MOCK_AI_LOG' => $logFile,
    ]);

    $backendEnv = [
        'DB_CONNECTION' => 'sqlite',
        'DB_SQLITE_PATH' => $dbPath,
        'AI_SERVICE_URL' => "http://127.0.0.1:{$mockPort}",
        'AI_INTERNAL_KEY' => INTERNAL_KEY,
        'AI_TIMEOUT_SECONDS' => '2',
        'STORE_OPEN_HOUR' => '10',
        'STORE_CLOSE_HOUR' => '21',
    ];
    $port = freePort();
    startServer($port, ['-t', $backendDir . DIRECTORY_SEPARATOR . 'public'], $backendEnv);
    $base = "http://127.0.0.1:{$port}";
    echo "Backend {$base} (temporary database), stand-in AI service on port {$mockPort}\n\n";

    mockMode(['mode' => 'ok']);

    // ---------------------------------------------------------------
    echo "--- SUITE 1: Waktu WIB dan login ---\n";
    // ---------------------------------------------------------------
    $health = api('GET', "{$base}/api/health");
    check('[WIB] /api/health reports the +07:00 offset', str_ends_with((string) ($health['data']['timestamp'] ?? ''), '+07:00'), (string) ($health['data']['timestamp'] ?? $health['raw']));

    $login = api('POST', "{$base}/api/auth/login", ['username' => 'owner', 'password' => 'semesta123']);
    $token = (string) ($login['data']['token'] ?? '');
    check('[Auth] Owner can log in', $login['status'] === 200 && $token !== '', "status {$login['status']}");

    $db = new PDO('sqlite:' . $dbPath, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $tokenRow = $db->query("SELECT expires_at FROM user_tokens ORDER BY created_at DESC LIMIT 1")->fetch();
    $expiresIn = strtotime((string) ($tokenRow['expires_at'] ?? '')) - time();
    check('[Auth] Login token expires in 30 days', abs($expiresIn - 30 * 86400) < 120, "expires_at " . ($tokenRow['expires_at'] ?? '-'));

    $order = api('POST', "{$base}/api/orders", [
        'order_type' => 'dine_in',
        'pay_later' => true,
        'total' => 20000,
        'items' => [['product_id' => 2, 'product_name' => 'Ayam Paket Lengkap', 'product_price' => 20000, 'quantity' => 1]],
    ], $token);
    $createdAt = (string) ($order['data']['order']['created_at'] ?? '');
    check('[WIB] A new order is stamped with the current WIB time', $createdAt !== '' && abs(strtotime($createdAt) - time()) < 120, "created_at {$createdAt}, now " . date('Y-m-d H:i:s'));

    $db->exec("INSERT INTO user_tokens (token, user_id, created_at, expires_at) VALUES ('token-kedaluwarsa', 1, '2020-01-01 00:00:00', '2020-01-31 00:00:00')");
    $db->exec("INSERT INTO users (name, username, password_hash, role) VALUES ('Kasir Tes', 'kasir_tes', 'x', 'kasir')");
    $cashierId = (int) $db->lastInsertId();
    $db->exec("INSERT INTO user_tokens (token, user_id, created_at, expires_at) VALUES ('token-kasir', {$cashierId}, '2020-01-01 00:00:00', '2099-01-01 00:00:00')");

    $requests = count(mockRequests());
    $noToken = api('POST', "{$base}/api/ai/insight", ['period' => 'today']);
    $badToken = api('POST', "{$base}/api/ai/chat", ['question' => 'Halo'], 'token-ngawur');
    $expired = api('POST', "{$base}/api/ai/recommendations", ['product_ids' => [4]], 'token-kedaluwarsa');
    $cashier = api('POST', "{$base}/api/ai/insight", ['period' => 'today'], 'token-kasir');
    check('[Auth] /api/ai/* without a token returns 401', $noToken['status'] === 401, "status {$noToken['status']}");
    check('[Auth] An unknown token returns 401', $badToken['status'] === 401, "status {$badToken['status']}");
    check('[Auth] An expired token returns 401', $expired['status'] === 401, "status {$expired['status']}");
    check('[Auth] A non-owner role returns 403', $cashier['status'] === 403, "status {$cashier['status']}");
    $export = api('GET', "{$base}/api/backup", null, 'token-kasir');
    $restore = api('POST', "{$base}/api/backup/restore", [], 'token-kasir');
    $menu = api('GET', "{$base}/api/products", null, 'token-kasir');
    check('[Auth] A non-owner cannot export or restore a backup but can read the menu', $export['status'] === 403 && $restore['status'] === 403 && $menu['status'] === 200, "status {$export['status']}/{$restore['status']}/{$menu['status']}");
    check('[Auth] Rejected requests never reach the AI service', count(mockRequests()) === $requests);
    $cashierRecs = api('POST', "{$base}/api/ai/recommendations", ['product_ids' => [4]], 'token-kasir');
    $cashierChat = api('POST', "{$base}/api/ai/chat", ['question' => 'Halo'], 'token-kasir');
    check('[Auth] A cashier gets menu suggestions but not the chat', $cashierRecs['status'] === 200 && $cashierChat['status'] === 403, "status {$cashierRecs['status']}/{$cashierChat['status']}");
    $me = api('GET', "{$base}/api/auth/me", null, 'token-kedaluwarsa');
    check('[Auth] /api/auth/me also rejects an expired token', $me['status'] === 401, "status {$me['status']}");

    // ---------------------------------------------------------------
    echo "\n--- SUITE 2: Ringkasan penjualan untuk AI ---\n";
    // ---------------------------------------------------------------
    $yesterdayNoon = (new DateTimeImmutable('yesterday'))->setTime(12, 0)->format('Y-m-d H:i:s');
    $db->exec("INSERT INTO transactions (id, order_number, order_type, total, payment_method, is_voided, created_at) VALUES ('TX-KEMARIN-1', 1, 'takeaway', 50000, 'cash', 0, '{$yesterdayNoon}')");
    $lowIngredient = $db->query("SELECT id, name FROM ingredients ORDER BY id LIMIT 1")->fetch();
    $db->exec("UPDATE ingredients SET stock = 1, min_stock = 5 WHERE id = " . (int) $lowIngredient['id']);

    $insight = api('POST', "{$base}/api/ai/insight", ['period' => '7days'], $token);
    $sent = lastMockRequest();
    $summary = is_array($sent['body'] ?? null) ? $sent['body'] : [];
    check('[Insight] Forwarded to /v1/insight with X-Internal-Key', ($sent['path'] ?? '') === '/v1/insight' && ($sent['key'] ?? '') === INTERNAL_KEY);
    check('[Insight] The AI answer is passed on unchanged', $insight['status'] === 200 && ($insight['data']['summary'] ?? '') === 'Ringkasan dari mock.', "status {$insight['status']}");
    $problems = summaryProblems($summary);
    check('[Payload] Matches the SalesSummary schema', $problems === [], implode('; ', $problems));
    check('[Payload] period and timezone', ($summary['period'] ?? '') === '7days' && ($summary['timezone'] ?? '') === 'Asia/Jakarta');

    $report = api('GET', "{$base}/api/reports/summary?period=7days", null, $token);
    $sameAsReport = true;
    foreach (['total_omset', 'order_count', 'portions_sold', 'avg_order', 'void_count'] as $key) {
        $sameAsReport = $sameAsReport && ($report['data'][$key] ?? null) === ($summary['kpi'][$key] ?? null);
    }
    check('[Payload] kpi equals /api/reports/summary (same numbers as the dashboard)', $sameAsReport, json_encode($summary['kpi'] ?? null) . ' vs ' . $report['raw']);

    $hours = array_column($summary['peak_hours'] ?? [], 'orders', 'hour');
    $allOpeningHours = array_diff(range(10, 20), array_keys($hours)) === [];
    check('[Payload] peak_hours lists every opening hour 10-20, quiet ones too', $allOpeningHours && in_array(0, $hours, true), json_encode($summary['peak_hours'] ?? null));
    check('[Payload] peak_hours adds up to order_count', array_sum($hours) === ($summary['kpi']['order_count'] ?? -1));
    check('[Payload] Customer notes are never sent', !str_contains((string) ($sent['raw'] ?? ''), 'customer_note') && !str_contains((string) ($sent['raw'] ?? ''), 'Sambal pisah'));
    check('[Payload] by_channel has dine_in and takeaway', array_column($summary['by_channel'] ?? [], 'channel') === ['dine_in', 'takeaway'], json_encode($summary['by_channel'] ?? null));
    check('[Payload] low_stock lists an ingredient at or below its minimum', in_array($lowIngredient['name'], array_column($summary['low_stock'] ?? [], 'name'), true));

    api('POST', "{$base}/api/ai/insight", ['period' => 'today'], $token);
    $today = lastMockRequest()['body'] ?? [];
    $currentHour = (int) date('G');
    $onlyPastHours = array_filter($today['peak_hours'] ?? [], static fn(array $h): bool => $h['hour'] >= $currentHour) === [];
    check('[Payload] For today, peak_hours only has finished hours', $onlyPastHours, json_encode($today['peak_hours'] ?? null));
    check('[Payload] previous_kpi for today is yesterday', ($today['previous_kpi']['order_count'] ?? null) === 1 && ($today['previous_kpi']['total_omset'] ?? null) === 50000, json_encode($today['previous_kpi'] ?? null));

    $badPeriod = api('POST', "{$base}/api/ai/insight", ['period' => 'tahun'], $token);
    check('[Insight] An unknown period returns 400', $badPeriod['status'] === 400, "status {$badPeriod['status']}");

    // ---------------------------------------------------------------
    echo "\n--- SUITE 3: Chat ---\n";
    // ---------------------------------------------------------------
    $chat = api('POST', "{$base}/api/ai/chat", ['question' => '  Jam berapa paling sepi?  ', 'period' => 'month'], $token);
    $sent = lastMockRequest();
    check('[Chat] Forwards {question, data} to /v1/chat', $chat['status'] === 200 && ($sent['path'] ?? '') === '/v1/chat' && array_keys($sent['body'] ?? []) === ['question', 'data']);
    check('[Chat] The question is trimmed and the summary uses the chosen period', ($sent['body']['question'] ?? '') === 'Jam berapa paling sepi?' && ($sent['body']['data']['period'] ?? '') === 'month');
    check('[Chat] data matches the SalesSummary schema', summaryProblems($sent['body']['data'] ?? []) === []);

    $requests = count(mockRequests());
    $empty = api('POST', "{$base}/api/ai/chat", ['question' => '   '], $token);
    $tooLong = api('POST', "{$base}/api/ai/chat", ['question' => str_repeat('a', 501)], $token);
    check('[Chat] An empty question returns 400', $empty['status'] === 400, "status {$empty['status']}");
    check('[Chat] A question over 500 characters returns 400', $tooLong['status'] === 400, "status {$tooLong['status']}");
    check('[Chat] Invalid questions never reach the AI service', count(mockRequests()) === $requests);
    $exactly500 = api('POST', "{$base}/api/ai/chat", ['question' => str_repeat('é', 500)], $token);
    check('[Chat] 500 characters (not bytes) is still accepted', $exactly500['status'] === 200, "status {$exactly500['status']}");

    // ---------------------------------------------------------------
    echo "\n--- SUITE 4: Rekomendasi menu ---\n";
    // ---------------------------------------------------------------
    $db->exec("UPDATE products SET is_available = 0 WHERE id = 21");
    mockMode(['mode' => 'ok', 'items' => [
        ['product_id' => 19, 'score' => 0.9],
        ['product_id' => 999, 'score' => 0.8],
        ['product_id' => 21, 'score' => 0.7],
        ['product_id' => 4, 'score' => 0.65],
        ['product_id' => 17, 'score' => 0.6],
        ['product_id' => 18, 'score' => 0.5],
        ['product_id' => 20, 'score' => 0.4],
    ]]);
    $recs = api('POST', "{$base}/api/ai/recommendations", ['product_ids' => ['4', 2, 'abc', 4, -1, 'P-123']], $token);
    $sent = lastMockRequest();
    check('[Recs] Sends clean cart ids and asks for 5', ($sent['body'] ?? null) === ['product_ids' => [4, 2], 'limit' => 5], json_encode($sent['body'] ?? null));
    check('[Recs] Drops unknown, unavailable and in-cart products, keeps 3 in order', array_column($recs['data']['items'] ?? [], 'product_id') === [19, 17, 18], $recs['raw']);
    $first = $recs['data']['items'][0] ?? [];
    check('[Recs] Items carry name and price from the database, not the score', array_keys($first) === ['product_id', 'name', 'price', 'category'] && $first['name'] === 'Nasi Putih' && $first['price'] === 4000, json_encode($first));
    $two = api('POST', "{$base}/api/ai/recommendations", ['product_ids' => [4], 'limit' => 2], $token);
    check('[Recs] limit is respected', count($two['data']['items'] ?? []) === 2);
    $requests = count(mockRequests());
    $emptyCart = api('POST', "{$base}/api/ai/recommendations", ['product_ids' => []], $token);
    check('[Recs] An empty cart gives an empty list without calling the AI', $emptyCart['status'] === 200 && ($emptyCart['data']['items'] ?? null) === [] && count(mockRequests()) === $requests);

    // ---------------------------------------------------------------
    echo "\n--- SUITE 5: Saat AI service bermasalah ---\n";
    // ---------------------------------------------------------------
    mockMode(['mode' => 'rate_limited']);
    $limited = api('POST', "{$base}/api/ai/insight", ['period' => 'today'], $token);
    check('[Errors] 429 with fallback is passed on', $limited['status'] === 429 && ($limited['data']['error'] ?? '') === 'rate_limited' && isset($limited['data']['fallback']['summary']), $limited['raw']);

    mockMode(['mode' => 'invalid_request']);
    $invalid = api('POST', "{$base}/api/ai/chat", ['question' => 'Halo'], $token);
    check('[Errors] 422 from the AI service is passed on', $invalid['status'] === 422 && ($invalid['data']['error'] ?? '') === 'invalid_request');

    mockMode(['mode' => 'unauthorized']);
    $rejected = api('POST', "{$base}/api/ai/insight", [], $token);
    check('[Errors] A wrong X-Internal-Key becomes 502, not a logout (401)', $rejected['status'] === 502 && ($rejected['data']['error'] ?? '') === 'ai_service_rejected', $rejected['raw']);

    mockMode(['mode' => 'not_json']);
    $garbled = api('POST', "{$base}/api/ai/insight", [], $token);
    check('[Errors] A non-JSON answer becomes 502', $garbled['status'] === 502 && ($garbled['data']['error'] ?? '') === 'ai_service_invalid_response', $garbled['raw']);

    $deadPort = freePort();
    $port2 = freePort();
    startServer($port2, ['-t', $backendDir . DIRECTORY_SEPARATOR . 'public'], array_merge($backendEnv, ['AI_SERVICE_URL' => "http://127.0.0.1:{$deadPort}"]));
    $down = api('POST', "http://127.0.0.1:{$port2}/api/ai/insight", [], $token);
    check('[Errors] AI service not running gives our own 503 message', $down['status'] === 503 && ($down['data']['error'] ?? '') === 'ai_service_unreachable' && ($down['data']['message'] ?? '') !== '', $down['raw']);

    $port3 = freePort();
    startServer($port3, ['-t', $backendDir . DIRECTORY_SEPARATOR . 'public'], array_merge($backendEnv, ['AI_INTERNAL_KEY' => ' ']));
    $requests = count(mockRequests());
    $unset = api('POST', "http://127.0.0.1:{$port3}/api/ai/insight", [], $token);
    check('[Errors] Missing AI_INTERNAL_KEY gives 503 without calling the AI', $unset['status'] === 503 && ($unset['data']['error'] ?? '') === 'ai_not_configured' && count(mockRequests()) === $requests, $unset['raw']);

    mockMode(['mode' => 'slow', 'seconds' => 4]);
    $started = microtime(true);
    $slow = api('POST', "{$base}/api/ai/insight", [], $token);
    $elapsed = microtime(true) - $started;
    check('[Errors] A slow AI service times out with 504 (AI_TIMEOUT_SECONDS)', $slow['status'] === 504 && ($slow['data']['error'] ?? '') === 'ai_service_timeout' && $elapsed < 3.8, sprintf('status %d after %.1fs', $slow['status'], $elapsed));
} catch (Throwable $e) {
    $failed++;
    echo "\nERROR: " . $e->getMessage() . "\n";
} finally {
    stopServers();
    usleep(300000);
    foreach ([$dbPath, $controlFile, $logFile] as $file) {
        @unlink($file);
    }
    @rmdir($tmpDir);
}

echo "\n=================================================================\n";
echo " AI TEST SUMMARY\n";
echo " Total Checks: {$total}\n";
echo " Passed:       {$passed}\n";
echo " Failed:       {$failed}\n";
echo "=================================================================\n";

exit($failed === 0 ? 0 : 1);
