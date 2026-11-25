<?php

declare(strict_types=1);

echo "=== UMKM AYAM CABE IJO SEMESTA - WAVE 3 VERIFICATION ===\n\n";

$port = 8897;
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
    curl_setopt($ch, CURLOPT_TIMEOUT, 10);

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
    // 1. Health check
    echo "[TEST 1] GET /api/health\n";
    $res = httpRequest('GET', "http://{$host}/api/health");
    if ($res['status'] === 200 && ($res['data']['status'] ?? '') === 'ok') {
        echo "PASS: Server healthy (driver: {$res['data']['driver']})\n\n";
    } else {
        echo "FAIL: Server health check failed\n\n";
        $allPass = false;
    }

    // 2. Fetch all products & attached recipes
    echo "[TEST 2] GET /api/products (verify recipes attached)\n";
    $res = httpRequest('GET', "http://{$host}/api/products");
    $products = $res['data'] ?? [];
    $hasRecipes = false;
    if (is_array($products) && count($products) >= 24) {
        foreach ($products as $p) {
            if (!empty($p['recipe'])) {
                $hasRecipes = true;
                break;
            }
        }
    }
    if ($res['status'] === 200 && $hasRecipes) {
        echo "PASS: Fetched " . count($products) . " products with recipes attached\n\n";
    } else {
        echo "FAIL: Products fetch failed or recipes missing\n\n";
        $allPass = false;
    }

    // 3. Product management: Create, Toggle, SetRecipe, Update, Delete
    echo "[TEST 3] Product CRUD & Recipe Management\n";
    $newProd = [
        'name' => 'Ayam Bakar Madu Semesta',
        'category' => 'ayam',
        'price' => 25000,
        'description' => 'Ayam bakar bumbu madu gurih manis',
        'is_available' => 1,
        'tag' => 'BARU',
        'recipe' => [
            ['ingredient_id' => 1, 'amount' => 1],
            ['ingredient_id' => 8, 'amount' => 1],
        ],
    ];
    $resCreate = httpRequest('POST', "http://{$host}/api/products", $newProd);
    $createdProdId = $resCreate['data']['id'] ?? 0;
    $createdRecipes = $resCreate['data']['recipe'] ?? [];

    $resToggle = httpRequest('POST', "http://{$host}/api/products/{$createdProdId}/toggle");
    $toggledAvail = $resToggle['data']['is_available'] ?? null;

    $resRecipe = httpRequest('POST', "http://{$host}/api/products/{$createdProdId}/recipe", [
        ['ingredient_id' => 1, 'amount' => 2],
        ['ingredient_id' => 9, 'amount' => 1],
    ]);
    $updatedRecipeCount = count($resRecipe['data']['recipe'] ?? []);

    $resDel = httpRequest('DELETE', "http://{$host}/api/products/{$createdProdId}");

    if (
        $resCreate['status'] === 201 &&
        $createdProdId > 0 &&
        count($createdRecipes) === 2 &&
        $toggledAvail === 0 &&
        $updatedRecipeCount === 2 &&
        $resDel['status'] === 200
    ) {
        echo "PASS: Product create, toggle availability, setRecipe, and delete succeeded\n\n";
    } else {
        echo "FAIL: Product management test failed\n\n";
        $allPass = false;
    }

    // 4. Create Order with Atomic Stock Deduction
    echo "[TEST 4] Create Order with Atomic Stock Deduction\n";
    // Check initial stock of Ingredient 1 (Ayam Potong)
    $resIngBefore = httpRequest('GET', "http://{$host}/api/ingredients");
    $stockMapBefore = [];
    foreach ($resIngBefore['data'] as $ing) {
        $stockMapBefore[$ing['id']] = (int) $ing['stock'];
    }
    $ayamBefore = $stockMapBefore[1] ?? 0;
    echo "Ingredient 1 (Ayam Potong) stock before order: {$ayamBefore}\n";

    // Order 2 portions of Product 1 (Ayam Paket Special)
    // Product 1 requires: Ing 1 (x1), Ing 8 (x1), Ing 9 (x1), Ing 5 (x1) per portion
    // For 2 portions: Ing 1 requires 2
    $orderPayload = [
        'order_type' => 'dine_in',
        'customer_note' => 'Sambal banyakin',
        'payment_method' => 'cash',
        'cash_received' => 70000,
        'items' => [
            [
                'product_id' => 1,
                'quantity' => 2,
                'note' => 'Jangan pedas banget',
            ],
        ],
    ];

    $resOrder = httpRequest('POST', "http://{$host}/api/orders", $orderPayload);
    echo "Order create status: {$resOrder['status']}\n";
    $orderData = $resOrder['data']['order'] ?? null;
    $txData = $resOrder['data']['transaction'] ?? null;
    $orderId = $orderData['id'] ?? '';
    $txId = $txData['id'] ?? '';
    $orderNumber = $orderData['order_number'] ?? 0;
    $changeAmount = $txData['change_amount'] ?? -1;

    // Check stock after order
    $resIngAfter = httpRequest('GET', "http://{$host}/api/ingredients");
    $stockMapAfter = [];
    foreach ($resIngAfter['data'] as $ing) {
        $stockMapAfter[$ing['id']] = (int) $ing['stock'];
    }
    $ayamAfter = $stockMapAfter[1] ?? 0;
    echo "Ingredient 1 (Ayam Potong) stock after order: {$ayamAfter} (expected: " . ($ayamBefore - 2) . ")\n";

    if (
        $resOrder['status'] === 201 &&
        !empty($orderId) &&
        !empty($txId) &&
        $orderNumber >= 1 &&
        $changeAmount === 10000 &&
        $ayamAfter === ($ayamBefore - 2)
    ) {
        echo "PASS: Order created atomically, order_number: {$orderNumber}, stock deducted correctly\n\n";
    } else {
        echo "FAIL: Order creation or stock deduction failed\n\n";
        $allPass = false;
    }

    // 5. Payment & Stock Insufficiency Validation
    echo "[TEST 5] Payment & Stock Validation\n";
    // Insufficient cash
    $resBadCash = httpRequest('POST', "http://{$host}/api/orders", [
        'order_type' => 'dine_in',
        'payment_method' => 'cash',
        'cash_received' => 10000, // Total is 60000
        'items' => [['product_id' => 1, 'quantity' => 2]],
    ]);
    echo "Bad cash response code: {$resBadCash['status']}\n";

    // Insufficient stock
    $resBadStock = httpRequest('POST', "http://{$host}/api/orders", [
        'order_type' => 'dine_in',
        'payment_method' => 'cash',
        'cash_received' => 99999999,
        'items' => [['product_id' => 1, 'quantity' => 9999]],
    ]);
    echo "Bad stock response code: {$resBadStock['status']}\n";

    if ($resBadCash['status'] === 400 && $resBadStock['status'] === 400) {
        echo "PASS: Insufficient cash and stock correctly rejected with HTTP 400\n\n";
    } else {
        echo "FAIL: Validation errors not rejected properly\n\n";
        $allPass = false;
    }

    // 6. Kitchen Queue: Active -> Complete -> Reopen
    echo "[TEST 6] Kitchen Queue: Active -> Complete -> Reopen\n";
    $resActive = httpRequest('GET', "http://{$host}/api/orders?status=active");
    $activeOrders = $resActive['data'] ?? [];
    $foundInActive = false;
    foreach ($activeOrders as $o) {
        if ($o['id'] === $orderId) {
            $foundInActive = true;
            break;
        }
    }
    echo "Found in active queue: " . ($foundInActive ? 'YES' : 'NO') . "\n";

    // Complete order
    $resComp = httpRequest('POST', "http://{$host}/api/orders/{$orderId}/complete");
    $resCompletedList = httpRequest('GET', "http://{$host}/api/orders?status=completed");
    $foundInCompleted = false;
    foreach ($resCompletedList['data'] ?? [] as $o) {
        if ($o['id'] === $orderId) {
            $foundInCompleted = true;
            break;
        }
    }
    echo "Found in completed queue: " . ($foundInCompleted ? 'YES' : 'NO') . "\n";

    // Reopen order
    $resReopen = httpRequest('POST', "http://{$host}/api/orders/{$orderId}/reopen");
    $reopenedStatus = $resReopen['data']['status'] ?? '';
    echo "Status after reopen: {$reopenedStatus}\n";

    if ($foundInActive && $foundInCompleted && $reopenedStatus === 'active') {
        echo "PASS: Kitchen queue state transitions (active -> completed -> reopen) verified\n\n";
    } else {
        echo "FAIL: Kitchen queue transitions failed\n\n";
        $allPass = false;
    }

    // 7. Transactions, Summary & Void Restoration
    echo "[TEST 7] Transactions, Summary & Void Stock Restoration\n";
    $resTx = httpRequest('GET', "http://{$host}/api/transactions?period=today");
    $txCount = is_array($resTx['data']) ? count($resTx['data']) : 0;
    echo "Transactions today count: {$txCount}\n";

    $resSummaryBefore = httpRequest('GET', "http://{$host}/api/reports/summary?period=today");
    $omsetBefore = $resSummaryBefore['data']['total_omset'] ?? 0;
    echo "Summary omset before void: {$omsetBefore}\n";

    // Void transaction
    $resVoid = httpRequest('POST', "http://{$host}/api/transactions/{$txId}/void", [
        'void_reason' => 'Customer changed mind',
    ]);
    echo "Void status: {$resVoid['status']}\n";

    // Check stock restored
    $resIngAfterVoid = httpRequest('GET', "http://{$host}/api/ingredients");
    $stockMapAfterVoid = [];
    foreach ($resIngAfterVoid['data'] as $ing) {
        $stockMapAfterVoid[$ing['id']] = (int) $ing['stock'];
    }
    $ayamAfterVoid = $stockMapAfterVoid[1] ?? 0;
    echo "Ingredient 1 stock after void: {$ayamAfterVoid} (expected restored to: {$ayamBefore})\n";

    // Summary after void
    $resSummaryAfter = httpRequest('GET', "http://{$host}/api/reports/summary?period=today");
    $omsetAfter = $resSummaryAfter['data']['total_omset'] ?? 0;
    echo "Summary omset after void: {$omsetAfter}\n";

    // Prevent double void
    $resDoubleVoid = httpRequest('POST', "http://{$host}/api/transactions/{$txId}/void", ['reason' => 'test']);
    echo "Double void status: {$resDoubleVoid['status']} (expected: 400)\n";

    if (
        $resVoid['status'] === 200 &&
        $ayamAfterVoid === $ayamBefore &&
        $omsetAfter < $omsetBefore &&
        $resDoubleVoid['status'] === 400
    ) {
        echo "PASS: Transaction voided, stock restored, summary excludes voided, double-void rejected\n\n";
    } else {
        echo "FAIL: Transaction void or stock restoration failed\n\n";
        $allPass = false;
    }

    // 8. Database Backup & Restore
    echo "[TEST 8] Backup Export and Restore\n";
    $resBackup = httpRequest('GET', "http://{$host}/api/backup");
    $backupData = $resBackup['data'] ?? [];
    $requiredTables = ['ingredients', 'products', 'product_recipes', 'categories', 'orders', 'order_items', 'transactions'];
    $tablesPresent = true;
    foreach ($requiredTables as $tbl) {
        if (!isset($backupData['tables'][$tbl])) {
            $tablesPresent = false;
            break;
        }
    }
    echo "All 7 tables present in backup: " . ($tablesPresent ? 'YES' : 'NO') . "\n";

    // Restore backup
    $resRestore = httpRequest('POST', "http://{$host}/api/backup/restore", $backupData);
    $restoreSuccess = $resRestore['data']['success'] ?? false;
    echo "Restore status: {$resRestore['status']}, success: " . ($restoreSuccess ? 'YES' : 'NO') . "\n";

    if ($resBackup['status'] === 200 && $tablesPresent && $restoreSuccess) {
        echo "PASS: Database backup exported and restored cleanly\n\n";
    } else {
        echo "FAIL: Backup export or restore failed\n\n";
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
    echo "ALL WAVE 3 TESTS PASSED SUCCESSFULLY! \n";
    echo "========================================\n";
    exit(0);
} else {
    echo "========================================\n";
    echo "SOME TESTS FAILED!                      \n";
    echo "========================================\n";
    exit(1);
}
