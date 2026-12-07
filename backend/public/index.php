<?php

declare(strict_types=1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}

header("Content-Type: application/json; charset=UTF-8");

require_once dirname(__DIR__) . '/config/Config.php';
require_once dirname(__DIR__) . '/config/Database.php';
require_once dirname(__DIR__) . '/controllers/AuthController.php';
require_once dirname(__DIR__) . '/controllers/CategoryController.php';
require_once dirname(__DIR__) . '/controllers/IngredientController.php';
require_once dirname(__DIR__) . '/controllers/ProductController.php';
require_once dirname(__DIR__) . '/controllers/OrderController.php';
require_once dirname(__DIR__) . '/controllers/TransactionController.php';
require_once dirname(__DIR__) . '/controllers/BackupController.php';
require_once dirname(__DIR__) . '/controllers/AiController.php';

// Dates and times follow the warung's local time (WIB)
date_default_timezone_set(Config::TIMEZONE);

function jsonResponse(mixed $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit(0);
}

function jsonError(string $message, int $status = 400, mixed $errors = null): void
{
    http_response_code($status);
    $response = ['error' => $message, 'message' => $message];
    if ($errors !== null) {
        $response['errors'] = $errors;
    }
    echo json_encode($response, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit(0);
}

function getRequestBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw !== false && trim($raw) !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return !empty($_POST) ? $_POST : [];
}

function getBearerToken(): ?string
{
    $auth = trim($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if ($auth === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $auth = trim($headers['Authorization'] ?? $headers['authorization'] ?? '');
    }
    if ($auth !== '' && preg_match('/Bearer\s+(\S+)/i', $auth, $m)) {
        return $m[1];
    }
    return $auth !== '' ? $auth : null;
}

function parseRequest(): array
{
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $uri = $_SERVER['REQUEST_URI'] ?? '/';
    $path = parse_url($uri, PHP_URL_PATH) ?: '/';
    $apiPos = strpos($path, '/api');
    $path = ($apiPos !== false) ? substr($path, $apiPos) : '/' . ltrim($path, '/');
    $path = rtrim($path, '/');
    return [$method, $path === '' ? '/' : $path];
}

[$method, $path] = parseRequest();

try {
    $pdo = Database::getConnection();

    // Health
    if ($method === 'GET' && ($path === '/api/health' || $path === '/health')) {
        jsonResponse(['status' => 'ok', 'timestamp' => date('c'), 'driver' => $pdo->getAttribute(PDO::ATTR_DRIVER_NAME), 'database_fallback' => Database::isFallback()]);
    }

    // Auth
    if ($method === 'POST' && $path === '/api/auth/login') {
        jsonResponse(AuthController::login($pdo, getRequestBody()), 200);
    }
    if ($method === 'GET' && $path === '/api/auth/me') {
        jsonResponse(AuthController::me($pdo, getBearerToken() ?? ''), 200);
    }

    // Every route below needs a login; backup and restore are for the owner only.
    // The /api/ai/* routes check the login themselves (AiController).
    if (!str_starts_with($path, '/api/ai/')) {
        $roles = str_starts_with($path, '/api/backup') ? ['owner'] : [];
        AuthController::requireUser($pdo, getBearerToken(), $roles);
    }

    // Categories
    if ($method === 'GET' && $path === '/api/categories') {
        jsonResponse(CategoryController::getAll($pdo), 200);
    }
    if ($method === 'POST' && $path === '/api/categories') {
        jsonResponse(CategoryController::create($pdo, getRequestBody()), 201);
    }
    if ($method === 'DELETE' && preg_match('#^/api/categories/([^/]+)$#', $path, $m)) {
        jsonResponse(CategoryController::delete($pdo, $m[1]), 200);
    }

    // Ingredients
    if ($method === 'GET' && $path === '/api/ingredients') {
        jsonResponse(IngredientController::getAll($pdo), 200);
    }
    if ($method === 'POST' && $path === '/api/ingredients') {
        jsonResponse(IngredientController::create($pdo, getRequestBody()), 201);
    }
    if ($method === 'POST' && $path === '/api/ingredients/restock-all') {
        jsonResponse(IngredientController::restockAll($pdo), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/ingredients/(\d+)/adjust$#', $path, $m)) {
        jsonResponse(IngredientController::adjustStock($pdo, (int) $m[1], getRequestBody()), 200);
    }
    if ($method === 'PUT' && preg_match('#^/api/ingredients/(\d+)$#', $path, $m)) {
        jsonResponse(IngredientController::update($pdo, (int) $m[1], getRequestBody()), 200);
    }
    if ($method === 'DELETE' && preg_match('#^/api/ingredients/(\d+)$#', $path, $m)) {
        jsonResponse(IngredientController::delete($pdo, (int) $m[1]), 200);
    }

    // Products
    if ($method === 'GET' && $path === '/api/products') {
        jsonResponse(ProductController::getAll($pdo), 200);
    }
    if ($method === 'POST' && $path === '/api/products') {
        jsonResponse(ProductController::create($pdo, getRequestBody()), 201);
    }
    if ($method === 'POST' && preg_match('#^/api/products/(\d+)/toggle$#', $path, $m)) {
        jsonResponse(ProductController::toggleAvailability($pdo, (int) $m[1]), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/products/(\d+)/recipe$#', $path, $m)) {
        $b = getRequestBody();
        jsonResponse(ProductController::setRecipe($pdo, (int) $m[1], $b['recipe'] ?? $b['recipes'] ?? $b), 200);
    }
    if ($method === 'PUT' && preg_match('#^/api/products/(\d+)$#', $path, $m)) {
        jsonResponse(ProductController::update($pdo, (int) $m[1], getRequestBody()), 200);
    }
    if ($method === 'DELETE' && preg_match('#^/api/products/(\d+)$#', $path, $m)) {
        jsonResponse(ProductController::delete($pdo, (int) $m[1]), 200);
    }

    // Orders
    if ($method === 'GET' && $path === '/api/orders') {
        $status = (string) ($_GET['status'] ?? 'active');
        jsonResponse(OrderController::getOrders($pdo, $status), 200);
    }
    if ($method === 'POST' && $path === '/api/orders') {
        jsonResponse(OrderController::createOrder($pdo, getRequestBody()), 201);
    }
    if ($method === 'POST' && preg_match('#^/api/orders/([^/]+)/complete$#', $path, $m)) {
        jsonResponse(OrderController::completeOrder($pdo, $m[1]), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/orders/([^/]+)/reopen$#', $path, $m)) {
        jsonResponse(OrderController::reopenOrder($pdo, $m[1]), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/orders/([^/]+)/deliver$#', $path, $m)) {
        jsonResponse(OrderController::deliverOrder($pdo, $m[1]), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/orders/([^/]+)/bill$#', $path, $m)) {
        jsonResponse(OrderController::billOrder($pdo, $m[1]), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/orders/([^/]+)/pay$#', $path, $m)) {
        jsonResponse(OrderController::payOrder($pdo, $m[1], getRequestBody()), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/orders/([^/]+)/cancel$#', $path, $m)) {
        jsonResponse(OrderController::cancelOrder($pdo, $m[1]), 200);
    }

    // Transactions & Reports
    if ($method === 'GET' && $path === '/api/transactions') {
        $period = (string) ($_GET['period'] ?? 'today');
        jsonResponse(TransactionController::getTransactions($pdo, $period), 200);
    }
    if ($method === 'POST' && preg_match('#^/api/transactions/([^/]+)/void$#', $path, $m)) {
        jsonResponse(TransactionController::voidTransaction($pdo, $m[1], getRequestBody()), 200);
    }
    if ($method === 'GET' && $path === '/api/reports/summary') {
        $period = (string) ($_GET['period'] ?? 'today');
        jsonResponse(TransactionController::getSummary($pdo, $period), 200);
    }

    // AI assistant: login check + sales summary, then forwarded to the AI service
    if ($method === 'POST' && $path === '/api/ai/insight') {
        [$body, $status] = AiController::insight($pdo, getBearerToken(), getRequestBody());
        jsonResponse($body, $status);
    }
    if ($method === 'POST' && $path === '/api/ai/chat') {
        [$body, $status] = AiController::chat($pdo, getBearerToken(), getRequestBody());
        jsonResponse($body, $status);
    }
    if ($method === 'POST' && $path === '/api/ai/recommendations') {
        [$body, $status] = AiController::recommendations($pdo, getBearerToken(), getRequestBody());
        jsonResponse($body, $status);
    }

    // Backup & Restore
    if ($method === 'GET' && $path === '/api/backup') {
        jsonResponse(BackupController::export($pdo), 200);
    }
    if ($method === 'POST' && $path === '/api/backup/restore') {
        jsonResponse(BackupController::restore($pdo, getRequestBody()), 200);
    }

    jsonError("Not Found: {$method} {$path}", 404);
} catch (InvalidArgumentException $e) {
    $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? (int) $e->getCode() : 400;
    jsonError($e->getMessage(), $code);
} catch (RuntimeException $e) {
    $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? (int) $e->getCode() : 400;
    jsonError($e->getMessage(), $code);
} catch (Throwable $e) {
    jsonError($e->getMessage(), 500);
}
