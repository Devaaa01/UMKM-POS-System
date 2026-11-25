<?php

declare(strict_types=1);

require_once __DIR__ . '/config/Database.php';

try {
    echo "Connecting to database via Database::getConnection()...\n";
    $pdo = Database::getConnection();

    // Verify PDO instance and driver
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    echo "Connected driver: {$driver}\n";

    // Verify attributes
    $errmode = $pdo->getAttribute(PDO::ATTR_ERRMODE);
    $fetchMode = $pdo->getAttribute(PDO::ATTR_DEFAULT_FETCH_MODE);
    echo "ATTR_ERRMODE is EXCEPTION: " . ($errmode === PDO::ERRMODE_EXCEPTION ? 'YES' : 'NO') . "\n";
    echo "ATTR_DEFAULT_FETCH_MODE is ASSOC: " . ($fetchMode === PDO::FETCH_ASSOC ? 'YES' : 'NO') . "\n";
    try {
        $emulatePrepares = $pdo->getAttribute(PDO::ATTR_EMULATE_PREPARES);
        echo "ATTR_EMULATE_PREPARES is FALSE: " . ($emulatePrepares === false ? 'YES' : 'NO') . "\n";
    } catch (PDOException $e) {
        echo "ATTR_EMULATE_PREPARES read unsupported by driver ({$driver})\n";
    }

    // Query users
    $userStmt = $pdo->query("SELECT id, name, username, password_hash, role FROM users WHERE username = 'owner'");
    $user = $userStmt->fetch();
    echo "User found: " . ($user ? $user['name'] : 'NOT FOUND') . "\n";
    $passValid = $user ? password_verify('semesta123', $user['password_hash']) : false;
    echo "Password 'semesta123' verify: " . ($passValid ? 'PASS' : 'FAIL') . "\n";

    // Query categories
    $catStmt = $pdo->query("SELECT COUNT(*) AS total FROM categories");
    $catCount = (int) $catStmt->fetch()['total'];
    echo "Categories count: {$catCount} (expected: 6)\n";

    // Query ingredients
    $ingStmt = $pdo->query("SELECT COUNT(*) AS total FROM ingredients");
    $ingCount = (int) $ingStmt->fetch()['total'];
    echo "Ingredients count: {$ingCount} (expected: 9)\n";

    // Query products
    $prodStmt = $pdo->query("SELECT COUNT(*) AS total FROM products");
    $prodCount = (int) $prodStmt->fetch()['total'];
    echo "Products count: {$prodCount} (expected: 24)\n";

    // Query recipes
    $recipeStmt = $pdo->query("SELECT COUNT(*) AS total FROM product_recipes");
    $recipeCount = (int) $recipeStmt->fetch()['total'];
    echo "Product recipes count: {$recipeCount} (expected: 33)\n";

    if ($catCount === 6 && $ingCount === 9 && $prodCount === 24 && $recipeCount === 33 && $passValid) {
        echo "ALL CHECKS PASSED!\n";
        exit(0);
    } else {
        echo "CHECKS FAILED!\n";
        exit(1);
    }
} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
    exit(1);
}
