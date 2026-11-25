<?php

declare(strict_types=1);

echo "=== UMKM AYAM CABE IJO SEMESTA - WAVE 2 VERIFICATION ===\n\n";

$port = 8899;
$host = "127.0.0.1:{$port}";
$publicDir = __DIR__ . '/public';

$isWin = strtoupper(substr(PHP_OS, 0, 3)) === 'WIN';
if ($isWin) {
    $cmd = sprintf('powershell -NoProfile -NonInteractive -Command "Start-Process php -ArgumentList \'-S %s -t \\"%s\\"\' -WindowStyle Hidden"', $host, $publicDir);
    exec($cmd);
} else {
    $cmd = sprintf('php -S %s -t "%s" > /dev/null 2>&1 &', $host, $publicDir);
    exec($cmd);
}

$started = false;
for ($i = 0; $i < 25; $i++) {
    usleep(200000);
    $conn = @fsockopen('127.0.0.1', $port, $errno, $errstr, 0.5);
    if ($conn) {
        fclose($conn);
        $started = true;
        break;
    }
}

if (!$started) {
    echo "FAILED: Server did not start on {$host}\n";
    exit(1);
}

echo "Web server running on http://{$host}\n\n";

function httpRequest(string $method, string $url, ?array $body = null, ?string $token = null): array
{
    $ch = curl_init($url);
    $headers = [
        'Content-Type: application/json',
        'Accept: application/json',
    ];

    if ($token !== null) {
        $headers[] = "Authorization: Bearer {$token}";
    }

    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_TIMEOUT, 5);

    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }

    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);

    if ($raw === false) {
        return ['status' => 0, 'data' => null, 'error' => $err];
    }

    $data = json_decode((string) $raw, true);
    return ['status' => $status, 'data' => $data, 'raw' => $raw];
}

$allPass = true;

try {
    // 1. GET /api/health
    echo "[TEST 1] GET /api/health\n";
    $res = httpRequest('GET', "http://{$host}/api/health");
    echo "Status: {$res['status']}\n";
    echo "Response: " . json_encode($res['data']) . "\n";
    if ($res['status'] === 200 && ($res['data']['status'] ?? '') === 'ok' && !empty($res['data']['driver'])) {
        echo "PASS: Health check ok (driver: {$res['data']['driver']})\n\n";
    } else {
        echo "FAIL: Health check failed\n\n";
        $allPass = false;
    }

    // 2. POST /api/auth/login
    echo "[TEST 2] POST /api/auth/login (owner / semesta123)\n";
    $res = httpRequest('POST', "http://{$host}/api/auth/login", [
        'username' => 'owner',
        'password' => 'semesta123',
    ]);
    echo "Status: {$res['status']}\n";
    echo "Response: " . json_encode($res['data']) . "\n";
    $token = $res['data']['token'] ?? null;
    $user = $res['data']['user'] ?? null;
    if ($res['status'] === 200 && !empty($token) && ($user['username'] ?? '') === 'owner') {
        echo "PASS: Login success. Token: " . substr((string)$token, 0, 16) . "...\n\n";
    } else {
        echo "FAIL: Login failed\n\n";
        $allPass = false;
    }

    // 2b. GET /api/auth/me (authenticated)
    echo "[TEST 2b] GET /api/auth/me with Bearer token\n";
    $res = httpRequest('GET', "http://{$host}/api/auth/me", null, (string) $token);
    echo "Status: {$res['status']}\n";
    echo "Response: " . json_encode($res['data']) . "\n";
    if ($res['status'] === 200 && ($res['data']['username'] ?? '') === 'owner') {
        echo "PASS: Profile retrieved for {$res['data']['name']}\n\n";
    } else {
        echo "FAIL: Auth me failed\n\n";
        $allPass = false;
    }

    // 3. GET /api/categories
    echo "[TEST 3] GET /api/categories\n";
    $res = httpRequest('GET', "http://{$host}/api/categories");
    echo "Status: {$res['status']}\n";
    $catCount = is_array($res['data']) ? count($res['data']) : 0;
    echo "Categories count: {$catCount}\n";
    if ($res['status'] === 200 && $catCount >= 6) {
        echo "PASS: Categories retrieved successfully\n\n";
    } else {
        echo "FAIL: Categories query failed\n\n";
        $allPass = false;
    }

    // 4. GET /api/ingredients
    echo "[TEST 4] GET /api/ingredients\n";
    $res = httpRequest('GET', "http://{$host}/api/ingredients");
    echo "Status: {$res['status']}\n";
    $ingCount = is_array($res['data']) ? count($res['data']) : 0;
    echo "Ingredients count: {$ingCount}\n";
    if ($res['status'] === 200 && $ingCount >= 9) {
        echo "PASS: Ingredients retrieved successfully\n\n";
    } else {
        echo "FAIL: Ingredients query failed\n\n";
        $allPass = false;
    }

    // 5. POST /api/ingredients/{id}/adjust
    echo "[TEST 5] POST /api/ingredients/1/adjust (delta: +5)\n";
    $res = httpRequest('POST', "http://{$host}/api/ingredients/1/adjust", ['delta' => 5]);
    echo "Status: {$res['status']}\n";
    echo "Stock after +5: " . ($res['data']['stock'] ?? 'unknown') . "\n";
    $stock1 = $res['data']['stock'] ?? null;

    echo "POST /api/ingredients/1/adjust (exactStock: 25)\n";
    $res2 = httpRequest('POST', "http://{$host}/api/ingredients/1/adjust", ['exactStock' => 25]);
    echo "Status: {$res2['status']}\n";
    echo "Stock after exactStock 25: " . ($res2['data']['stock'] ?? 'unknown') . "\n";
    $stock2 = $res2['data']['stock'] ?? null;

    if ($res['status'] === 200 && $res2['status'] === 200 && $stock2 === 25) {
        echo "PASS: Ingredient stock adjusted correctly\n\n";
    } else {
        echo "FAIL: Stock adjust failed\n\n";
        $allPass = false;
    }

    // 6. POST /api/ingredients/restock-all
    echo "[TEST 6] POST /api/ingredients/restock-all\n";
    $res = httpRequest('POST', "http://{$host}/api/ingredients/restock-all");
    echo "Status: {$res['status']}\n";
    $firstStock = $res['data'][0]['stock'] ?? null;
    $firstInitial = $res['data'][0]['initial_stock'] ?? null;
    echo "Item 1 Stock: {$firstStock}, Initial: {$firstInitial}\n";
    if ($res['status'] === 200 && is_array($res['data']) && $firstStock === $firstInitial) {
        echo "PASS: All ingredients restocked to initial_stock\n\n";
    } else {
        echo "FAIL: Restock-all failed\n\n";
        $allPass = false;
    }

    // 7. CORS preflight OPTIONS check
    echo "[TEST 7] OPTIONS /api/health (CORS preflight)\n";
    $ch = curl_init("http://{$host}/api/health");
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, 'OPTIONS');
    curl_setopt($ch, CURLOPT_HEADER, true);
    $out = (string) curl_exec($ch);
    $optStatus = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    echo "OPTIONS status: {$optStatus}\n";
    if ($optStatus === 200 && str_contains($out, 'Access-Control-Allow-Origin: *')) {
        echo "PASS: CORS preflight handled correctly\n\n";
    } else {
        echo "FAIL: CORS preflight failed\n\n";
        $allPass = false;
    }

} finally {
    if ($isWin) {
        $myPid = getmypid();
        exec("powershell -NoProfile -NonInteractive -Command \"Get-Process php -ErrorAction SilentlyContinue | Where-Object { \$_.Id -ne {$myPid} } | Stop-Process -Force\"");
    } else {
        exec("pkill -f 'php -S {$host}'");
    }
}

if ($allPass) {
    echo "========================================\n";
    echo "ALL WAVE 2 TESTS PASSED SUCCESSFULLY! \n";
    echo "========================================\n";
    exit(0);
} else {
    echo "========================================\n";
    echo "SOME TESTS FAILED!                      \n";
    echo "========================================\n";
    exit(1);
}
