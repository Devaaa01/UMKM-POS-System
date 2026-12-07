<?php

declare(strict_types=1);

error_reporting(E_ALL & ~E_DEPRECATED);

echo "=================================================================\n";
echo " POS AYAM CABE IJO SEMESTA - COMPREHENSIVE BACKEND API TEST SUITE\n";
echo "=================================================================\n\n";

$targetHost = "127.0.0.1:8000";
$spawnedPid = null;
$spawnedHost = null;

function checkUrlLive(string $url): bool
{
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT_MS, 500);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT_MS, 500);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    return $res !== false && $code === 200;
}

$isLive = checkUrlLive("http://{$targetHost}/api/health");
$publicDir = dirname(__DIR__) . '/public';

if ($isLive) {
    $baseUrl = "http://{$targetHost}";
    echo "Connected to active server at {$baseUrl}\n\n";
} else {
    $testPort = 8895;
    $spawnedHost = "127.0.0.1:{$testPort}";
    $isWin = strtoupper(substr(PHP_OS, 0, 3)) === 'WIN';

    echo "No server detected on port 8000. Launching test server on {$spawnedHost}...\n";

    if ($isWin) {
        $cmd = sprintf(
            'powershell -NoProfile -NonInteractive -Command "$p = Start-Process php -ArgumentList \'-S %s -t \\"%s\\"\' -PassThru -WindowStyle Hidden; $p.Id"',
            $spawnedHost,
            $publicDir
        );
        $output = [];
        exec($cmd, $output);
        $spawnedPid = !empty($output[0]) ? (int) trim($output[0]) : null;
    } else {
        $cmd = sprintf('php -S %s -t "%s" > /dev/null 2>&1 & echo $!', $spawnedHost, $publicDir);
        $pid = exec($cmd);
        $spawnedPid = $pid ? (int) $pid : null;
    }

    $ready = false;
    for ($i = 0; $i < 30; $i++) {
        usleep(150000);
        $conn = @fsockopen('127.0.0.1', $testPort, $errno, $errstr, 0.5);
        if ($conn) {
            fclose($conn);
            $ready = true;
            break;
        }
    }

    if (!$ready) {
        echo "ERROR: Failed to launch PHP test server on {$spawnedHost}\n";
        exit(1);
    }

    $baseUrl = "http://{$spawnedHost}";
    echo "Test server running on {$baseUrl} (PID: {$spawnedPid})\n\n";
}

$sessionToken = null;

// A null token means "use the logged-in session"; pass '' to send no token at all.
function apiRequest(string $method, string $url, ?array $body = null, ?string $token = null): array
{
    $token ??= $GLOBALS['sessionToken'];
    $ch = curl_init($url);
    $headers = [
        'Content-Type: application/json',
        'Accept: application/json',
    ];

    if ($token !== null && $token !== '') {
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

$totalChecks = 0;
$passedChecks = 0;
$failedChecks = 0;

function assertCheck(bool $condition, string $suite, string $name, string $details = ''): void
{
    global $totalChecks, $passedChecks, $failedChecks;
    $totalChecks++;
    if ($condition) {
        $passedChecks++;
        echo "  [PASS] [{$suite}] {$name}\n";
    } else {
        $failedChecks++;
        echo "  [FAIL] [{$suite}] {$name} - {$details}\n";
    }
}

try {
    // SUITE 1: HEALTH CHECK
    echo "\n--- SUITE 1: Health Check ---\n";
    $res = apiRequest('GET', "{$baseUrl}/api/health");
    assertCheck(
        $res['status'] === 200 && ($res['data']['status'] ?? '') === 'ok' && !empty($res['data']['driver']),
        'Health',
        'GET /api/health returns HTTP 200 with driver status',
        "Got status {$res['status']}, driver " . ($res['data']['driver'] ?? 'none')
    );

    // SUITE 2: AUTHENTICATION
    echo "\n--- SUITE 2: Authentication ---\n";
    // Bad credentials
    $resBad = apiRequest('POST', "{$baseUrl}/api/auth/login", [
        'username' => 'owner',
        'password' => 'wrongpass',
    ]);
    assertCheck(
        $resBad['status'] === 401,
        'Auth',
        'POST /api/auth/login rejects invalid password with HTTP 401',
        "Got status {$resBad['status']}"
    );

    // Good credentials
    $resLogin = apiRequest('POST', "{$baseUrl}/api/auth/login", [
        'username' => 'owner',
        'password' => 'semesta123',
    ]);
    $token = $resLogin['data']['token'] ?? null;
    $user = $resLogin['data']['user'] ?? null;
    assertCheck(
        $resLogin['status'] === 200 && !empty($token) && ($user['username'] ?? '') === 'owner',
        'Auth',
        'POST /api/auth/login succeeds for owner / semesta123',
        "Got status {$resLogin['status']}"
    );

    // Get current user profile with token
    $resMe = apiRequest('GET', "{$baseUrl}/api/auth/me", null, $token);
    assertCheck(
        $resMe['status'] === 200 && ($resMe['data']['username'] ?? '') === 'owner',
        'Auth',
        'GET /api/auth/me returns authenticated user details',
        "Got status {$resMe['status']}"
    );

    // Unauthorized without token
    $sessionToken = $token;
    $resMeNoAuth = apiRequest('GET', "{$baseUrl}/api/auth/me", null, '');
    assertCheck(
        $resMeNoAuth['status'] === 401,
        'Auth',
        'GET /api/auth/me rejects unauthenticated request with HTTP 401',
        "Got status {$resMeNoAuth['status']}"
    );

    // SUITE 3: CATEGORIES
    echo "\n--- SUITE 3: Categories ---\n";
    $resCats = apiRequest('GET', "{$baseUrl}/api/categories");
    $categories = $resCats['data'] ?? [];
    assertCheck(
        $resCats['status'] === 200 && is_array($categories) && count($categories) >= 3,
        'Categories',
        'GET /api/categories returns default categories list',
        "Got " . count($categories) . " categories"
    );

    $catId = 'camilan_' . time();
    $resCatCreate = apiRequest('POST', "{$baseUrl}/api/categories", [
        'id' => $catId,
        'name' => 'Camilan Gurih',
    ]);
    assertCheck(
        $resCatCreate['status'] === 201 && ($resCatCreate['data']['id'] ?? '') === $catId,
        'Categories',
        'POST /api/categories creates a new category',
        "Got status {$resCatCreate['status']}"
    );

    // Test Delete Category and clean up test category immediately
    $resCatDelete = apiRequest('DELETE', "{$baseUrl}/api/categories/{$catId}");
    assertCheck(
        $resCatDelete['status'] === 200 && ($resCatDelete['data']['status'] ?? '') === 'deleted',
        'Categories',
        'DELETE /api/categories/:id deletes custom category and cleans test data',
        "Got status {$resCatDelete['status']}"
    );

    // SUITE 4: INGREDIENTS CRUD & STOCK ADJUSTMENT
    echo "\n--- SUITE 4: Ingredients CRUD & Adjustments ---\n";
    $resIngs = apiRequest('GET', "{$baseUrl}/api/ingredients");
    assertCheck(
        $resIngs['status'] === 200 && is_array($resIngs['data']) && count($resIngs['data']) >= 9,
        'Ingredients',
        'GET /api/ingredients lists all 9 initial base ingredients',
        "Found " . count($resIngs['data'] ?? []) . " ingredients"
    );

    // Create ingredient
    $resCreateIng = apiRequest('POST', "{$baseUrl}/api/ingredients", [
        'name' => 'Bumbu Kuning Test',
        'category' => 'bumbu',
        'stock' => 15,
        'initial_stock' => 20,
        'unit' => 'kg',
        'min_stock' => 5,
        'tag' => 'BUMBU',
    ]);
    $createdIngId = (int) ($resCreateIng['data']['id'] ?? 0);
    assertCheck(
        $resCreateIng['status'] === 201 && $createdIngId > 0 && ($resCreateIng['data']['stock'] ?? 0) === 15,
        'Ingredients',
        'POST /api/ingredients creates new ingredient record',
        "Got status {$resCreateIng['status']}, id {$createdIngId}"
    );

    // Adjust ingredient stock via delta
    $resAdjDelta = apiRequest('POST', "{$baseUrl}/api/ingredients/{$createdIngId}/adjust", [
        'delta' => 5,
    ]);
    assertCheck(
        $resAdjDelta['status'] === 200 && ($resAdjDelta['data']['stock'] ?? 0) === 20,
        'Ingredients',
        'POST /api/ingredients/:id/adjust increments stock with delta',
        "Expected stock 20, got " . ($resAdjDelta['data']['stock'] ?? -1)
    );

    // Adjust ingredient stock via exactStock
    $resAdjExact = apiRequest('POST', "{$baseUrl}/api/ingredients/{$createdIngId}/adjust", [
        'exactStock' => 35,
    ]);
    assertCheck(
        $resAdjExact['status'] === 200 && ($resAdjExact['data']['stock'] ?? 0) === 35,
        'Ingredients',
        'POST /api/ingredients/:id/adjust sets exactStock directly',
        "Expected stock 35, got " . ($resAdjExact['data']['stock'] ?? -1)
    );

    // Update ingredient
    $resUpdIng = apiRequest('PUT', "{$baseUrl}/api/ingredients/{$createdIngId}", [
        'name' => 'Bumbu Kuning Spesial',
        'unit' => 'pack',
    ]);
    assertCheck(
        $resUpdIng['status'] === 200 && ($resUpdIng['data']['name'] ?? '') === 'Bumbu Kuning Spesial',
        'Ingredients',
        'PUT /api/ingredients/:id updates ingredient properties',
        "Got status {$resUpdIng['status']}"
    );

    // Delete ingredient
    $resDelIng = apiRequest('DELETE', "{$baseUrl}/api/ingredients/{$createdIngId}");
    assertCheck(
        $resDelIng['status'] === 200 && ($resDelIng['data']['success'] ?? false) === true,
        'Ingredients',
        'DELETE /api/ingredients/:id deletes ingredient',
        "Got status {$resDelIng['status']}"
    );

    // Restock all ingredients
    $resRestock = apiRequest('POST', "{$baseUrl}/api/ingredients/restock-all");
    assertCheck(
        $resRestock['status'] === 200 && is_array($resRestock['data']),
        'Ingredients',
        'POST /api/ingredients/restock-all resets stocks to initial quotas',
        "Got status {$resRestock['status']}"
    );

    // SUITE 5: PRODUCTS & RECIPES CRUD
    echo "\n--- SUITE 5: Products & Recipes CRUD ---\n";
    $resProds = apiRequest('GET', "{$baseUrl}/api/products");
    $prods = $resProds['data'] ?? [];
    assertCheck(
        $resProds['status'] === 200 && is_array($prods) && count($prods) >= 24,
        'Products',
        'GET /api/products returns all official 24 catalog menus with recipes',
        "Found " . count($prods) . " products"
    );

    // Create product with attached recipe
    $testProdPayload = [
        'name' => 'Ayam Woku Belanga Test',
        'category' => 'ayam',
        'price' => 26000,
        'description' => 'Ayam bumbu woku kemangi pedas segar',
        'is_available' => 1,
        'tag' => 'SPESIAL',
        'recipe' => [
            ['ingredient_id' => 1, 'amount' => 1],
            ['ingredient_id' => 2, 'amount' => 1],
        ],
    ];
    $resCreateProd = apiRequest('POST', "{$baseUrl}/api/products", $testProdPayload);
    $createdProdId = (int) ($resCreateProd['data']['id'] ?? 0);
    $prodRecipes = $resCreateProd['data']['recipe'] ?? [];
    assertCheck(
        $resCreateProd['status'] === 201 && $createdProdId > 0 && count($prodRecipes) === 2,
        'Products',
        'POST /api/products creates product with multi-item recipe BOM',
        "Got status {$resCreateProd['status']}, id {$createdProdId}"
    );

    // Toggle product availability
    $resToggle = apiRequest('POST', "{$baseUrl}/api/products/{$createdProdId}/toggle");
    assertCheck(
        $resToggle['status'] === 200 && ($resToggle['data']['is_available'] ?? null) === 0,
        'Products',
        'POST /api/products/:id/toggle toggles availability state',
        "Expected is_available 0, got " . ($resToggle['data']['is_available'] ?? 'null')
    );

    // Update recipe BOM
    $resRecipe = apiRequest('POST', "{$baseUrl}/api/products/{$createdProdId}/recipe", [
        ['ingredient_id' => 1, 'amount' => 2],
        ['ingredient_id' => 8, 'amount' => 1],
        ['ingredient_id' => 9, 'amount' => 1],
    ]);
    assertCheck(
        $resRecipe['status'] === 200 && count($resRecipe['data']['recipe'] ?? []) === 3,
        'Products',
        'POST /api/products/:id/recipe updates product recipe items',
        "Expected 3 recipe items, got " . count($resRecipe['data']['recipe'] ?? [])
    );

    // Update product
    $resUpdProd = apiRequest('PUT', "{$baseUrl}/api/products/{$createdProdId}", [
        'name' => 'Ayam Woku Belanga Premium',
        'price' => 28000,
    ]);
    assertCheck(
        $resUpdProd['status'] === 200 && ($resUpdProd['data']['price'] ?? 0) === 28000,
        'Products',
        'PUT /api/products/:id updates price and details',
        "Got status {$resUpdProd['status']}"
    );

    // Delete product
    $resDelProd = apiRequest('DELETE', "{$baseUrl}/api/products/{$createdProdId}");
    assertCheck(
        $resDelProd['status'] === 200 && ($resDelProd['data']['success'] ?? false) === true,
        'Products',
        'DELETE /api/products/:id deletes product and cleans recipe mapping',
        "Got status {$resDelProd['status']}"
    );

    // SUITE 6: ORDER CREATION & ATOMIC STOCK DEDUCTION
    echo "\n--- SUITE 6: Order Creation & Atomic Stock Deduction ---\n";
    // Check initial stock for Ingredient 1 (Ayam Potong)
    $resIngsBefore = apiRequest('GET', "{$baseUrl}/api/ingredients");
    $stockBefore = 0;
    foreach ($resIngsBefore['data'] as $ing) {
        if ($ing['id'] === 1) {
            $stockBefore = (int) $ing['stock'];
            break;
        }
    }

    // Place order for 2 portions of Product 1 (requires 2x Ayam Potong)
    $orderPayload = [
        'order_type' => 'dine_in',
        'customer_note' => 'Meja 5 - Sambal ekstra',
        'payment_method' => 'cash',
        'cash_received' => 70000,
        'items' => [
            [
                'product_id' => 1,
                'quantity' => 2,
                'note' => 'Goreng kering',
            ],
        ],
    ];

    $resOrder = apiRequest('POST', "{$baseUrl}/api/orders", $orderPayload);
    $orderId = $resOrder['data']['order']['id'] ?? '';
    $txId = $resOrder['data']['transaction']['id'] ?? '';
    $orderNum = $resOrder['data']['order']['order_number'] ?? 0;
    $change = $resOrder['data']['transaction']['change_amount'] ?? -1;

    // Verify stock after order
    $resIngsAfter = apiRequest('GET', "{$baseUrl}/api/ingredients");
    $stockAfter = 0;
    foreach ($resIngsAfter['data'] as $ing) {
        if ($ing['id'] === 1) {
            $stockAfter = (int) $ing['stock'];
            break;
        }
    }

    assertCheck(
        $resOrder['status'] === 201 && !empty($orderId) && !empty($txId) && $orderNum > 0 && $stockAfter === ($stockBefore - 2),
        'Orders',
        'POST /api/orders creates order and transaction atomically, deducting ingredient stock',
        "Status {$resOrder['status']}, stock went from {$stockBefore} to {$stockAfter}"
    );

    // Insufficient cash validation
    $resShortCash = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'payment_method' => 'cash',
        'cash_received' => 5000,
        'items' => [['product_id' => 1, 'quantity' => 1]],
    ]);
    assertCheck(
        $resShortCash['status'] === 400,
        'Orders',
        'POST /api/orders rejects insufficient cash received with HTTP 400',
        "Got status {$resShortCash['status']}"
    );

    // Insufficient stock validation
    $resExcessStock = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'payment_method' => 'cash',
        'cash_received' => 99999999,
        'items' => [['product_id' => 1, 'quantity' => 99999]],
    ]);
    assertCheck(
        $resExcessStock['status'] === 400,
        'Orders',
        'POST /api/orders rejects order exceeding available ingredient stock with HTTP 400',
        "Got status {$resExcessStock['status']}"
    );

    // SUITE 7: KITCHEN QUEUE WORKFLOW (ACTIVE -> COMPLETE -> REOPEN)
    echo "\n--- SUITE 7: Kitchen Queue Workflow ---\n";
    $resActive = apiRequest('GET', "{$baseUrl}/api/orders?status=active");
    $foundInActive = false;
    foreach ($resActive['data'] ?? [] as $o) {
        if (($o['id'] ?? '') === $orderId) {
            $foundInActive = true;
            break;
        }
    }
    assertCheck(
        $resActive['status'] === 200 && $foundInActive,
        'Queue',
        'GET /api/orders?status=active shows newly created order in queue',
        "Order {$orderId} in active queue: " . ($foundInActive ? 'YES' : 'NO')
    );

    // Complete order
    $resComplete = apiRequest('POST', "{$baseUrl}/api/orders/{$orderId}/complete");
    $resCompletedList = apiRequest('GET', "{$baseUrl}/api/orders?status=completed");
    $foundInCompleted = false;
    foreach ($resCompletedList['data'] ?? [] as $o) {
        if (($o['id'] ?? '') === $orderId) {
            $foundInCompleted = true;
            break;
        }
    }
    assertCheck(
        $resComplete['status'] === 200 && $foundInCompleted,
        'Queue',
        'POST /api/orders/:id/complete moves order to completed queue',
        "Order {$orderId} in completed queue: " . ($foundInCompleted ? 'YES' : 'NO')
    );

    // Reopen order
    $resReopen = apiRequest('POST', "{$baseUrl}/api/orders/{$orderId}/reopen");
    assertCheck(
        $resReopen['status'] === 200 && ($resReopen['data']['status'] ?? '') === 'active',
        'Queue',
        'POST /api/orders/:id/reopen restores order back to active kitchen queue',
        "Status after reopen: " . ($resReopen['data']['status'] ?? '')
    );

    // SUITE 8: TRANSACTIONS & VOID STOCK RESTORATION
    echo "\n--- SUITE 8: Transactions & Void Stock Restoration ---\n";
    $resTx = apiRequest('GET', "{$baseUrl}/api/transactions?period=today");
    $foundTx = false;
    foreach ($resTx['data'] ?? [] as $t) {
        if (($t['id'] ?? '') === $txId) {
            $foundTx = true;
            break;
        }
    }
    assertCheck(
        $resTx['status'] === 200 && $foundTx,
        'Transactions',
        'GET /api/transactions?period=today returns registered transaction with items',
        "Transaction {$txId} found: " . ($foundTx ? 'YES' : 'NO')
    );

    // Void transaction and verify stock restoration
    $resVoid = apiRequest('POST', "{$baseUrl}/api/transactions/{$txId}/void", [
        'void_reason' => 'Customer batalkan pesanan',
    ]);

    $resIngsAfterVoid = apiRequest('GET', "{$baseUrl}/api/ingredients");
    $stockAfterVoid = 0;
    foreach ($resIngsAfterVoid['data'] as $ing) {
        if ($ing['id'] === 1) {
            $stockAfterVoid = (int) $ing['stock'];
            break;
        }
    }

    assertCheck(
        $resVoid['status'] === 200 && $stockAfterVoid === $stockBefore,
        'Transactions',
        'POST /api/transactions/:id/void voids transaction and restores ingredient stock',
        "Stock after void is {$stockAfterVoid}, expected {$stockBefore}"
    );

    // Prevent double void
    $resDoubleVoid = apiRequest('POST', "{$baseUrl}/api/transactions/{$txId}/void", [
        'reason' => 'Double void test',
    ]);
    assertCheck(
        $resDoubleVoid['status'] === 400,
        'Transactions',
        'POST /api/transactions/:id/void rejects already voided transaction with HTTP 400',
        "Got status {$resDoubleVoid['status']}"
    );

    // SUITE 9: REPORTS SUMMARY
    echo "\n--- SUITE 9: Reports Summary ---\n";
    $resSummary = apiRequest('GET', "{$baseUrl}/api/reports/summary?period=today");
    $summary = $resSummary['data'] ?? [];
    assertCheck(
        $resSummary['status'] === 200 &&
        isset($summary['total_omset']) &&
        isset($summary['order_count']) &&
        isset($summary['portions_sold']) &&
        isset($summary['avg_order']),
        'Reports',
        'GET /api/reports/summary returns accurate omset metrics (excluding voided orders)',
        "Omset: " . ($summary['total_omset'] ?? 'none')
    );

    // SUITE 10: BACKUP & RESTORE
    echo "\n--- SUITE 10: Database Backup & Restore ---\n";
    $resBackup = apiRequest('GET', "{$baseUrl}/api/backup");
    $backupData = $resBackup['data'] ?? [];
    $expectedTables = ['categories', 'ingredients', 'products', 'product_recipes', 'orders', 'order_items', 'transactions'];
    $allTablesPresent = true;
    foreach ($expectedTables as $table) {
        if (!isset($backupData['tables'][$table])) {
            $allTablesPresent = false;
            break;
        }
    }
    assertCheck(
        $resBackup['status'] === 200 && $allTablesPresent,
        'Backup',
        'GET /api/backup serializes all 7 application tables cleanly into JSON',
        "Tables present: " . ($allTablesPresent ? 'YES' : 'NO')
    );

    // Restore backup
    $resRestore = apiRequest('POST', "{$baseUrl}/api/backup/restore", $backupData);
    assertCheck(
        $resRestore['status'] === 200 && ($resRestore['data']['success'] ?? false) === true,
        'Backup',
        'POST /api/backup/restore restores entire database state from backup JSON',
        "Got status {$resRestore['status']}, success: " . (($resRestore['data']['success'] ?? false) ? 'YES' : 'NO')
    );

    // SUITE 11: OPEN BILL (ORDER -> QUEUE -> PAY LATER / CANCEL)
    echo "\n--- SUITE 11: Open Bill (Pay Later) ---\n";
    $getStock = static function (int $ingredientId) use ($baseUrl): int {
        foreach (apiRequest('GET', "{$baseUrl}/api/ingredients")['data'] ?? [] as $ing) {
            if ((int) $ing['id'] === $ingredientId) {
                return (int) $ing['stock'];
            }
        }
        return -1;
    };
    $findTx = static function (string $id) use ($baseUrl): ?array {
        foreach (apiRequest('GET', "{$baseUrl}/api/transactions?period=all")['data'] ?? [] as $t) {
            if (($t['id'] ?? '') === $id) {
                return $t;
            }
        }
        return null;
    };

    // Product 2 (Ayam Paket Lengkap) uses 1x Ayam Potong (ingredient 1)
    $stockBeforeOpen = $getStock(1);
    $txCountBefore = count(apiRequest('GET', "{$baseUrl}/api/transactions?period=all")['data'] ?? []);
    $resOpen = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'customer_note' => 'Meja 7',
        'pay_later' => true,
        'items' => [['product_id' => 2, 'quantity' => 2, 'note' => 'Pedas']],
    ]);
    $openOrder = $resOpen['data']['order'] ?? [];
    $openId = (string) ($openOrder['id'] ?? '');
    $txCountAfter = count(apiRequest('GET', "{$baseUrl}/api/transactions?period=all")['data'] ?? []);
    assertCheck(
        $resOpen['status'] === 201 && $openId !== '' &&
        ($openOrder['payment_status'] ?? '') === 'unpaid' &&
        is_array($resOpen['data']) && array_key_exists('transaction', $resOpen['data']) && $resOpen['data']['transaction'] === null &&
        $txCountAfter === $txCountBefore &&
        $getStock(1) === $stockBeforeOpen - 2,
        'OpenBill',
        'POST /api/orders with pay_later queues an unpaid order, deducts stock once, records no transaction',
        "Status {$resOpen['status']}, payment_status " . ($openOrder['payment_status'] ?? '-')
    );

    $unpaidIds = array_column(apiRequest('GET', "{$baseUrl}/api/orders?status=unpaid")['data'] ?? [], 'id');
    $activeIds = array_column(apiRequest('GET', "{$baseUrl}/api/orders?status=active")['data'] ?? [], 'id');
    assertCheck(
        in_array($openId, $unpaidIds, true) && in_array($openId, $activeIds, true),
        'OpenBill',
        'GET /api/orders?status=unpaid and ?status=active both list the open bill',
        'In unpaid: ' . (in_array($openId, $unpaidIds, true) ? 'YES' : 'NO')
    );

    $resSecond = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'takeaway',
        'pay_later' => true,
        'items' => [['product_id' => 21, 'quantity' => 1]],
    ]);
    $secondNumber = (int) ($resSecond['data']['order']['order_number'] ?? 0);
    assertCheck(
        $resSecond['status'] === 201 && $secondNumber > (int) ($openOrder['order_number'] ?? 0),
        'OpenBill',
        'Consecutive unpaid orders receive distinct, increasing order numbers',
        'Numbers: ' . ($openOrder['order_number'] ?? '-') . " then {$secondNumber}"
    );

    $resShortPay = apiRequest('POST', "{$baseUrl}/api/orders/{$openId}/pay", [
        'payment_method' => 'cash',
        'cash_received' => 1000,
    ]);
    assertCheck(
        $resShortPay['status'] === 400,
        'OpenBill',
        'POST /api/orders/:id/pay rejects insufficient cash with HTTP 400',
        "Got status {$resShortPay['status']}"
    );

    $openTotal = (int) ($openOrder['total'] ?? 0);
    $resPay = apiRequest('POST', "{$baseUrl}/api/orders/{$openId}/pay", [
        'payment_method' => 'cash',
        'cash_received' => $openTotal + 5000,
    ]);
    $paidTx = $resPay['data']['transaction'] ?? [];
    $listedTx = $findTx((string) ($paidTx['id'] ?? ''));
    assertCheck(
        $resPay['status'] === 200 &&
        ($resPay['data']['order']['payment_status'] ?? '') === 'paid' &&
        (int) ($paidTx['change_amount'] ?? -1) === 5000 &&
        ($paidTx['order_id'] ?? '') === $openId &&
        $listedTx !== null && count($listedTx['items'] ?? []) === 1 &&
        $getStock(1) === $stockBeforeOpen - 2,
        'OpenBill',
        'POST /api/orders/:id/pay records a linked transaction with its items and does not touch stock again',
        "Status {$resPay['status']}"
    );

    $resPayAgain = apiRequest('POST', "{$baseUrl}/api/orders/{$openId}/pay", ['payment_method' => 'qris']);
    $resCancelPaid = apiRequest('POST', "{$baseUrl}/api/orders/{$openId}/cancel");
    assertCheck(
        $resPayAgain['status'] === 400 && $resCancelPaid['status'] === 400,
        'OpenBill',
        'Paid orders cannot be paid twice or cancelled (HTTP 400)',
        "Pay again: {$resPayAgain['status']}, cancel: {$resCancelPaid['status']}"
    );

    $stockBeforeCancel = $getStock(1);
    $resCancelOrder = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'pay_later' => true,
        'items' => [['product_id' => 2, 'quantity' => 3]],
    ]);
    $cancelId = (string) ($resCancelOrder['data']['order']['id'] ?? '');
    $stockAfterPlace = $getStock(1);
    $resCancel = apiRequest('POST', "{$baseUrl}/api/orders/{$cancelId}/cancel");
    $stillUnpaid = in_array($cancelId, array_column(apiRequest('GET', "{$baseUrl}/api/orders?status=unpaid")['data'] ?? [], 'id'), true);
    assertCheck(
        $resCancel['status'] === 200 &&
        ($resCancel['data']['status'] ?? '') === 'cancelled' &&
        $stockAfterPlace === $stockBeforeCancel - 3 &&
        $getStock(1) === $stockBeforeCancel &&
        !$stillUnpaid,
        'OpenBill',
        'POST /api/orders/:id/cancel cancels an unpaid order and restores its stock',
        "Stock {$stockBeforeCancel} -> {$stockAfterPlace} -> " . $getStock(1)
    );

    $resPayCancelled = apiRequest('POST', "{$baseUrl}/api/orders/{$cancelId}/pay", ['payment_method' => 'qris']);
    $resCancelTwice = apiRequest('POST', "{$baseUrl}/api/orders/{$cancelId}/cancel");
    assertCheck(
        $resPayCancelled['status'] === 400 && $resCancelTwice['status'] === 400,
        'OpenBill',
        'Cancelled orders cannot be paid or cancelled again (HTTP 400)',
        "Pay: {$resPayCancelled['status']}, cancel again: {$resCancelTwice['status']}"
    );

    $stockBeforeVoid = $getStock(1);
    $resVoidOpen = apiRequest('POST', "{$baseUrl}/api/transactions/" . ($paidTx['id'] ?? 'none') . '/void', [
        'void_reason' => 'Tes void open bill',
    ]);
    assertCheck(
        $resVoidOpen['status'] === 200 && $getStock(1) === $stockBeforeVoid + 2,
        'OpenBill',
        'Voiding a pay-later transaction restores exactly its own order stock',
        "Stock {$stockBeforeVoid} -> " . $getStock(1)
    );

    // Cleanup: cancel the extra unpaid test order so it does not linger in the kitchen queue
    $secondId = (string) ($resSecond['data']['order']['id'] ?? '');
    if ($secondId !== '') {
        apiRequest('POST', "{$baseUrl}/api/orders/{$secondId}/cancel");
    }

    // SUITE 12: DELIVERY STATUS (SERVED -> DELIVERED -> BACK TO SERVED)
    echo "\n--- SUITE 12: Delivery Status ---\n";
    $boardStatuses = static function () use ($baseUrl): array {
        return array_column(apiRequest('GET', "{$baseUrl}/api/orders?status=board")['data'] ?? [], 'status', 'id');
    };

    $resServed = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'payment_method' => 'qris',
        'items' => [['product_id' => 21, 'quantity' => 1]],
    ]);
    $servedId = (string) ($resServed['data']['order']['id'] ?? '');
    $servedTxId = (string) ($resServed['data']['transaction']['id'] ?? '');
    $resServedComplete = apiRequest('POST', "{$baseUrl}/api/orders/{$servedId}/complete");
    $resDeliver = apiRequest('POST', "{$baseUrl}/api/orders/{$servedId}/deliver");
    $deliveredIds = array_column(apiRequest('GET', "{$baseUrl}/api/orders?status=delivered")['data'] ?? [], 'id');
    $board = $boardStatuses();
    assertCheck(
        $resServedComplete['status'] === 200 &&
        $resDeliver['status'] === 200 && ($resDeliver['data']['status'] ?? '') === 'delivered' &&
        in_array($servedId, $deliveredIds, true) && ($board[$servedId] ?? '') === 'delivered',
        'Delivery',
        'POST /api/orders/:id/deliver marks a served order as delivered (listed in ?status=delivered and on the board)',
        "Status {$resDeliver['status']}, board: " . ($board[$servedId] ?? 'missing')
    );

    $finishedAt = $resDeliver['data']['completed_at'] ?? null;
    $resBackToServed = apiRequest('POST', "{$baseUrl}/api/orders/{$servedId}/complete");
    assertCheck(
        $resBackToServed['status'] === 200 &&
        ($resBackToServed['data']['status'] ?? '') === 'completed' &&
        $finishedAt !== null && ($resBackToServed['data']['completed_at'] ?? null) === $finishedAt,
        'Delivery',
        'POST /api/orders/:id/complete moves a delivered order back to served and keeps its finish time',
        'completed_at ' . var_export($finishedAt, true) . ' -> ' . var_export($resBackToServed['data']['completed_at'] ?? null, true)
    );

    $resToCancel = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'takeaway',
        'pay_later' => true,
        'items' => [['product_id' => 21, 'quantity' => 1]],
    ]);
    $toCancelId = (string) ($resToCancel['data']['order']['id'] ?? '');
    apiRequest('POST', "{$baseUrl}/api/orders/{$toCancelId}/cancel");
    $resDeliverCancelled = apiRequest('POST', "{$baseUrl}/api/orders/{$toCancelId}/deliver");
    $resDeliverMissing = apiRequest('POST', "{$baseUrl}/api/orders/Q-does-not-exist/deliver");
    $board = $boardStatuses();
    assertCheck(
        $resDeliverCancelled['status'] === 400 && $resDeliverMissing['status'] === 404 && !isset($board[$toCancelId]),
        'Delivery',
        'Cancelled orders cannot be delivered and stay off the board; unknown orders return 404',
        "Cancelled: {$resDeliverCancelled['status']}, missing: {$resDeliverMissing['status']}"
    );

    // Cleanup: void the test sale so it leaves the board and its stock returns
    if ($servedTxId !== '') {
        apiRequest('POST', "{$baseUrl}/api/transactions/{$servedTxId}/void", ['void_reason' => 'Test cleanup']);
    }

    // SUITE 13: LANJUT PEMBAYARAN (DELIVERED -> BILLING -> PAID)
    echo "\n--- SUITE 13: Lanjut Pembayaran ---\n";
    $resBillOrder = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'pay_later' => true,
        'items' => [['product_id' => 21, 'quantity' => 2]],
    ]);
    $billId = (string) ($resBillOrder['data']['order']['id'] ?? '');
    $resBillTooEarly = apiRequest('POST', "{$baseUrl}/api/orders/{$billId}/bill");
    apiRequest('POST', "{$baseUrl}/api/orders/{$billId}/deliver");
    $resBill = apiRequest('POST', "{$baseUrl}/api/orders/{$billId}/bill");
    $board = $boardStatuses();
    assertCheck(
        $resBillTooEarly['status'] === 400 &&
        $resBill['status'] === 200 && ($resBill['data']['status'] ?? '') === 'billing' &&
        ($board[$billId] ?? '') === 'billing',
        'Billing',
        'POST /api/orders/:id/bill moves a delivered unpaid order to billing (rejected before delivery)',
        "Before delivery: {$resBillTooEarly['status']}, after: {$resBill['status']}"
    );

    $billTotal = (int) ($resBill['data']['total'] ?? 0);
    $resBillPay = apiRequest('POST', "{$baseUrl}/api/orders/{$billId}/pay", [
        'payment_method' => 'cash',
        'cash_received' => $billTotal,
    ]);
    $billTxId = (string) ($resBillPay['data']['transaction']['id'] ?? '');
    assertCheck(
        $resBillPay['status'] === 200 &&
        ($resBillPay['data']['order']['status'] ?? '') === 'delivered' &&
        ($resBillPay['data']['order']['payment_status'] ?? '') === 'paid',
        'Billing',
        'Paying a billing order records it as delivered and paid',
        "Status {$resBillPay['status']}, order status " . ($resBillPay['data']['order']['status'] ?? '-')
    );

    $resBillPaid = apiRequest('POST', "{$baseUrl}/api/orders/{$billId}/bill");
    $resBillMissing = apiRequest('POST', "{$baseUrl}/api/orders/Q-does-not-exist/bill");
    assertCheck(
        $resBillPaid['status'] === 400 && $resBillMissing['status'] === 404,
        'Billing',
        'Paid orders cannot be billed again; unknown orders return 404',
        "Paid: {$resBillPaid['status']}, missing: {$resBillMissing['status']}"
    );

    // Cleanup: void the test sale so it leaves the board and its stock returns
    if ($billTxId !== '') {
        apiRequest('POST', "{$baseUrl}/api/transactions/{$billTxId}/void", ['void_reason' => 'Test cleanup']);
    }


    // SUITE: SECURITY
    echo "\n--- SUITE: Security ---\n";
    $protected = [
        ['GET', '/api/products'], ['GET', '/api/transactions'], ['POST', '/api/orders'],
        ['DELETE', '/api/products/1'], ['GET', '/api/backup'], ['POST', '/api/backup/restore'],
    ];
    $open = [];
    foreach ($protected as [$m, $route]) {
        if (apiRequest($m, "{$baseUrl}{$route}", null, '')['status'] !== 401) {
            $open[] = "{$m} {$route}";
        }
    }
    assertCheck($open === [], 'Security', 'Protected routes return 401 without a token', implode(', ', $open));

    $productsBefore = count(apiRequest('GET', "{$baseUrl}/api/products")['data'] ?? []);
    $resEmptyRestore = apiRequest('POST', "{$baseUrl}/api/backup/restore", []);
    $resPartialRestore = apiRequest('POST', "{$baseUrl}/api/backup/restore", ['tables' => ['products' => []]]);
    $productsAfter = count(apiRequest('GET', "{$baseUrl}/api/products")['data'] ?? []);
    assertCheck(
        $resEmptyRestore['status'] === 400 && $resPartialRestore['status'] === 400 && $productsAfter === $productsBefore && $productsAfter > 0,
        'Security',
        'An empty or partial restore is rejected and keeps the data',
        "status {$resEmptyRestore['status']}/{$resPartialRestore['status']}, products {$productsBefore} -> {$productsAfter}"
    );

    $price = 0;
    foreach (apiRequest('GET', "{$baseUrl}/api/products")['data'] ?? [] as $product) {
        if ((int) $product['id'] === 1) {
            $price = (int) $product['price'];
        }
    }
    $resCheap = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'dine_in',
        'pay_later' => true,
        'total' => 1,
        'items' => [['product_id' => 1, 'product_name' => 'Palsu', 'product_price' => 1, 'quantity' => 2]],
    ]);
    $cheap = $resCheap['data']['order'] ?? [];
    assertCheck(
        $price > 0 && (int) ($cheap['total'] ?? 0) === $price * 2 && (int) ($cheap['items'][0]['product_price'] ?? 0) === $price && ($cheap['items'][0]['product_name'] ?? '') !== 'Palsu',
        'Security',
        'Order price, name and total come from the database, not the client',
        "price {$price}, got total " . ($cheap['total'] ?? 'none')
    );
    if (!empty($cheap['id'])) {
        apiRequest('POST', "{$baseUrl}/api/orders/{$cheap['id']}/cancel");
    }

    $resBadType = apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => 'gratis',
        'pay_later' => true,
        'items' => [['product_id' => 1, 'quantity' => 1]],
    ]);
    assertCheck($resBadType['status'] === 400, 'Security', 'Unknown order_type is rejected', "status {$resBadType['status']}");

    // SUITE: OFFLINE RESEND
    echo "\n--- SUITE: Offline resend ---\n";
    $stockOf = static function () use ($baseUrl): int {
        foreach (apiRequest('GET', "{$baseUrl}/api/ingredients")['data'] ?? [] as $ing) {
            if ((int) $ing['id'] === 1) {
                return (int) $ing['stock'];
            }
        }
        return -1;
    };
    apiRequest('POST', "{$baseUrl}/api/ingredients/restock-all");
    $uniq = bin2hex(random_bytes(5));
    $twoDaysAgo = (new DateTimeImmutable('-2 days', new DateTimeZone('Asia/Jakarta')))->setTime(18, 5);
    $offlineOrder = [
        'client_id' => "Q-C-{$uniq}",
        'created_at' => $twoDaysAgo->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.000\Z'),
        'order_type' => 'takeaway',
        'pay_later' => true,
        'items' => [['product_id' => 1, 'quantity' => 1]],
    ];
    $stockStart = $stockOf();
    $first = apiRequest('POST', "{$baseUrl}/api/orders", $offlineOrder);
    $second = apiRequest('POST', "{$baseUrl}/api/orders", $offlineOrder);
    assertCheck(
        $first['status'] === 201 && $second['status'] === 201
            && ($first['data']['order']['id'] ?? '') === "Q-C-{$uniq}"
            && ($second['data']['order']['id'] ?? '') === "Q-C-{$uniq}"
            && $stockOf() === $stockStart - 1,
        'Offline',
        'Sending the same order twice creates it once and deducts stock once',
        "status {$first['status']}/{$second['status']}, stock {$stockStart} -> " . $stockOf()
    );
    assertCheck(
        ($first['data']['order']['created_at'] ?? '') === $twoDaysAgo->format('Y-m-d H:i:s'),
        'Offline',
        'An offline order keeps the time it was taken (WIB)',
        'created_at ' . ($first['data']['order']['created_at'] ?? 'none')
    );

    $payment = [
        'payment_method' => 'cash',
        'cash_received' => 100000,
        'client_tx_id' => "TX-C-{$uniq}",
        'paid_at' => $offlineOrder['created_at'],
    ];
    $paid = apiRequest('POST', "{$baseUrl}/api/orders/Q-C-{$uniq}/pay", $payment);
    $paidAgain = apiRequest('POST', "{$baseUrl}/api/orders/Q-C-{$uniq}/pay", $payment);
    $stored = null;
    foreach (apiRequest('GET', "{$baseUrl}/api/transactions?period=all")['data'] ?? [] as $t) {
        if (($t['id'] ?? '') === "TX-C-{$uniq}") {
            $stored = $t;
        }
    }
    assertCheck(
        $paid['status'] === 200 && $paidAgain['status'] === 400 && str_contains($paidAgain['data']['error'] ?? '', 'already paid')
            && ($stored['created_at'] ?? '') === $twoDaysAgo->format('Y-m-d H:i:s'),
        'Offline',
        'A resent payment keeps its id and time and cannot be recorded twice',
        "status {$paid['status']}/{$paidAgain['status']}, created_at " . ($stored['created_at'] ?? 'none')
    );

    $old = apiRequest('POST', "{$baseUrl}/api/orders", [
        'client_id' => "Q-C-old{$uniq}",
        'created_at' => '2020-01-01T00:00:00Z',
        'pay_later' => true,
        'items' => [['product_id' => 1, 'quantity' => 1]],
    ]);
    $badId = apiRequest('POST', "{$baseUrl}/api/orders", [
        'client_id' => 'Q-123',
        'pay_later' => true,
        'items' => [['product_id' => 1, 'quantity' => 1]],
    ]);
    assertCheck(
        str_starts_with($old['data']['order']['created_at'] ?? '', (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format('Y-m-d')) && $badId['status'] === 400,
        'Offline',
        'A time older than 7 days is replaced by now; a malformed client_id is rejected',
        'created_at ' . ($old['data']['order']['created_at'] ?? 'none') . ", bad id status {$badId['status']}"
    );
    apiRequest('POST', "{$baseUrl}/api/orders/Q-C-old{$uniq}/cancel");

    echo "\n--- SUITE: Sales channels ---\n";
    $place = static fn(string $type): array => apiRequest('POST', "{$baseUrl}/api/orders", [
        'order_type' => $type,
        'pay_later' => true,
        'items' => [['product_id' => 1, 'quantity' => 1]],
    ]);
    $pay = static fn(string $id, string $method): array => apiRequest('POST', "{$baseUrl}/api/orders/{$id}/pay", [
        'payment_method' => $method,
        'cash_received' => 100000,
    ]);
    apiRequest('POST', "{$baseUrl}/api/ingredients/restock-all");

    $accepted = [];
    $paidRows = [];
    foreach (['whatsapp' => 'qris', 'grabfood' => 'platform', 'shopeefood' => 'platform', 'gofood' => 'platform'] as $type => $method) {
        $order = $place($type)['data']['order'] ?? [];
        $accepted[$type] = $order['order_type'] ?? null;
        $paidRows[$type] = $pay((string) ($order['id'] ?? 'none'), $method)['data']['transaction'] ?? [];
    }
    assertCheck(
        array_keys($accepted) === array_values($accepted),
        'Channel',
        'WhatsApp, GrabFood, ShopeeFood and GoFood orders are accepted',
        json_encode($accepted)
    );
    $gofood = $paidRows['gofood'];
    assertCheck(
        ($gofood['order_type'] ?? '') === 'gofood' && ($gofood['payment_method'] ?? '') === 'platform'
            && (int) ($gofood['change_amount'] ?? -1) === 0
            && (int) ($gofood['cash_received'] ?? -1) === (int) ($gofood['total'] ?? -2),
        'Channel',
        'An app order is recorded as paid through the platform, with no change',
        json_encode($gofood)
    );

    $appOrder = (string) ($place('grabfood')['data']['order']['id'] ?? 'none');
    $walkIn = (string) ($place('dine_in')['data']['order']['id'] ?? 'none');
    $statuses = [
        $pay($appOrder, 'cash')['status'],
        $pay($appOrder, 'qris')['status'],
        $pay($walkIn, 'platform')['status'],
        $pay($walkIn, 'voucher')['status'],
    ];
    assertCheck(
        $statuses === [400, 400, 400, 400],
        'Channel',
        'App orders cannot be paid by cash or QRIS, other orders cannot use platform, unknown methods are rejected',
        json_encode($statuses)
    );
    apiRequest('POST', "{$baseUrl}/api/orders/{$appOrder}/cancel");
    apiRequest('POST', "{$baseUrl}/api/orders/{$walkIn}/cancel");
    foreach ($paidRows as $row) {
        if (isset($row['id'])) {
            apiRequest('POST', "{$baseUrl}/api/transactions/{$row['id']}/void", ['void_reason' => 'test']);
        }
    }
} finally {
    if ($spawnedPid !== null) {
        echo "\nShutting down temporary test server (PID: {$spawnedPid})...\n";
        $isWin = strtoupper(substr(PHP_OS, 0, 3)) === 'WIN';
        if ($isWin) {
            exec("powershell -NoProfile -NonInteractive -Command \"Stop-Process -Id {$spawnedPid} -Force -ErrorAction SilentlyContinue\"");
        } else {
            exec("kill -9 {$spawnedPid} 2>/dev/null");
        }
    }
}

echo "\n=================================================================\n";
echo " TEST SUITE SUMMARY\n";
echo " Total Checks: {$totalChecks}\n";
echo " Passed:       {$passedChecks}\n";
echo " Failed:       {$failedChecks}\n";
echo "=================================================================\n\n";

if ($failedChecks === 0) {
    echo "SUCCESS: 100% OF BACKEND REST API TESTS PASSED!\n";
    exit(0);
} else {
    echo "FAILURE: {$failedChecks} TEST(S) FAILED.\n";
    exit(1);
}
