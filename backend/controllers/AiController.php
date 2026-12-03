<?php

declare(strict_types=1);

/**
 * Bridge between the frontend and the AI service (folder ai-service, made by AE).
 *
 * The frontend never calls the AI service itself. This controller checks the
 * login, builds the sales summary from the database, and forwards it with the
 * shared secret X-Internal-Key. Contract: ai-service/docs/API_CONTRACT.md,
 * with ai-service/app/schemas.py as the source of truth.
 *
 * Every public method returns [response body, HTTP status].
 */
class AiController
{
    /** Who may use each endpoint. Contract v1 (draft): owner only. */
    private const ROLES = [
        'insight' => ['owner'],
        'chat' => ['owner'],
        'recommendations' => ['owner'],
    ];

    private const PERIODS = ['today', '7days', 'month'];
    private const CHANNELS = ['dine_in', 'takeaway', 'whatsapp', 'grabfood', 'shopeefood', 'gofood'];
    private const TOP_MENU_LIMIT = 10;
    private const LOW_STOCK_LIMIT = 20;
    private const QUESTION_MAX_CHARS = 500;
    private const DEFAULT_OPEN_HOUR = 10;
    private const DEFAULT_CLOSE_HOUR = 21;

    /**
     * The AI service may suggest products that are sold out or deleted here.
     * Ask for its maximum (5) so that 3 usually remain after filtering.
     */
    private const RECOMMENDATION_REQUEST_LIMIT = 5;
    private const RECOMMENDATION_DEFAULT_LIMIT = 3;

    /** Our own errors, for when the AI service gives no usable answer. */
    private const FAILURES = [
        'not_configured' => [503, 'ai_not_configured', 'Asisten AI belum diatur di server (AI_INTERNAL_KEY masih kosong).'],
        'no_http_client' => [503, 'ai_not_configured', 'PHP di server belum bisa menghubungi layanan AI. Aktifkan ekstensi curl atau allow_url_fopen.'],
        'no_https' => [503, 'ai_not_configured', 'PHP di server belum bisa membuka alamat HTTPS. Aktifkan ekstensi curl atau openssl.'],
        'unreachable' => [503, 'ai_service_unreachable', 'Asisten AI sedang tidak aktif. Coba lagi nanti.'],
        'timeout' => [504, 'ai_service_timeout', 'Asisten AI terlalu lama merespons. Coba lagi sebentar lagi.'],
        'invalid' => [502, 'ai_service_invalid_response', 'Jawaban dari layanan AI tidak bisa dibaca.'],
        'rejected' => [502, 'ai_service_rejected', 'Kunci akses ke layanan AI tidak cocok. Cek AI_INTERNAL_KEY di backend/.env.'],
    ];

    public static function insight(PDO $pdo, ?string $token, array $data): array
    {
        AuthController::requireUser($pdo, $token, self::ROLES['insight']);
        $period = self::period($data);

        return self::forward('/v1/insight', self::salesSummary($pdo, $period));
    }

    public static function chat(PDO $pdo, ?string $token, array $data): array
    {
        AuthController::requireUser($pdo, $token, self::ROLES['chat']);

        $question = trim((string) ($data['question'] ?? ''));
        $length = self::charCount($question);
        if ($question === '') {
            throw new InvalidArgumentException('Pertanyaan tidak boleh kosong.', 400);
        }
        if ($length === null) {
            throw new InvalidArgumentException('Pertanyaan berisi karakter yang tidak valid.', 400);
        }
        if ($length > self::QUESTION_MAX_CHARS) {
            throw new InvalidArgumentException('Pertanyaan maksimal ' . self::QUESTION_MAX_CHARS . ' karakter.', 400);
        }

        $period = self::period($data);

        return self::forward('/v1/chat', [
            'question' => $question,
            'data' => self::salesSummary($pdo, $period),
        ]);
    }

    public static function recommendations(PDO $pdo, ?string $token, array $data): array
    {
        AuthController::requireUser($pdo, $token, self::ROLES['recommendations']);

        $cart = self::productIds($data['product_ids'] ?? []);
        $limit = (int) ($data['limit'] ?? self::RECOMMENDATION_DEFAULT_LIMIT);
        $limit = max(1, min(self::RECOMMENDATION_REQUEST_LIMIT, $limit));

        if ($cart === []) {
            return [['items' => [], 'strategy' => null, 'generated_at' => date('c')], 200];
        }

        [$body, $status] = self::forward('/v1/recommendations', [
            'product_ids' => $cart,
            'limit' => self::RECOMMENDATION_REQUEST_LIMIT,
        ]);
        if ($status !== 200) {
            return [$body, $status];
        }
        if (!isset($body['items']) || !is_array($body['items'])) {
            return self::failure('invalid');
        }

        // Keep the AI's order; the score is only for ranking and is not passed on
        $suggested = [];
        foreach ($body['items'] as $item) {
            $id = is_array($item) ? ($item['product_id'] ?? null) : null;
            if (is_int($id) && $id > 0 && !in_array($id, $cart, true) && !in_array($id, $suggested, true)) {
                $suggested[] = $id;
            }
        }

        $onSale = [];
        if ($suggested !== []) {
            $placeholders = implode(', ', array_fill(0, count($suggested), '?'));
            $stmt = $pdo->prepare("
                SELECT id, name, price, category
                FROM products
                WHERE id IN ({$placeholders}) AND COALESCE(is_available, 1) = 1
            ");
            $stmt->execute($suggested);
            foreach ($stmt->fetchAll() as $row) {
                $onSale[(int) $row['id']] = $row;
            }
        }

        $items = [];
        foreach ($suggested as $id) {
            if (!isset($onSale[$id])) {
                continue; // sold out, hidden, or deleted from the menu
            }
            $items[] = [
                'product_id' => $id,
                'name' => (string) $onSale[$id]['name'],
                'price' => (int) $onSale[$id]['price'],
                'category' => $onSale[$id]['category'] !== null ? (string) $onSale[$id]['category'] : null,
            ];
            if (count($items) >= $limit) {
                break;
            }
        }

        return [[
            'items' => $items,
            'strategy' => $body['strategy'] ?? null,
            'generated_at' => $body['generated_at'] ?? date('c'),
        ], 200];
    }

    // ------------------------------------------------------------------
    // Sales summary (SalesSummary in ai-service/app/schemas.py)
    // ------------------------------------------------------------------

    private static function salesSummary(PDO $pdo, string $period): array
    {
        [$from, $previousFrom, $previousTo] = self::periodDates($period);

        // The current period has no end date, exactly like /api/reports/summary
        $kpi = TransactionController::getKpi($pdo, $from, null);
        $previous = TransactionController::getKpi($pdo, $previousFrom, $previousTo);

        $summary = [
            'period' => $period,
            'timezone' => Config::TIMEZONE,
            'kpi' => $kpi,
        ];
        // No transactions at all last period: nothing to compare with
        if ($previous['order_count'] > 0 || $previous['void_count'] > 0) {
            $summary['previous_kpi'] = $previous;
        }
        $summary['top_menu'] = self::topMenu($pdo, $from);
        $summary['peak_hours'] = $kpi['order_count'] > 0 ? self::peakHours($pdo, $period, $from) : [];

        $channels = self::salesByChannel($pdo, $from);
        if ($channels !== []) {
            $summary['by_channel'] = $channels;
        }
        $summary['low_stock'] = self::lowStock($pdo);

        return $summary;
    }

    /**
     * First day of the period, then the first and last day of the period it
     * is compared with (contract: today → yesterday, 7days → the 7 days before,
     * month → the same number of days at the start of last month).
     *
     * @return array{0: string, 1: string, 2: string}
     */
    private static function periodDates(string $period): array
    {
        $today = new DateTimeImmutable('today');

        if ($period === '7days') {
            return [
                $today->modify('-6 days')->format('Y-m-d'),
                $today->modify('-13 days')->format('Y-m-d'),
                $today->modify('-7 days')->format('Y-m-d'),
            ];
        }

        if ($period === 'month') {
            $firstDay = $today->modify('first day of this month');
            $previousFirst = $firstDay->modify('-1 month');
            $previousLast = $previousFirst->modify('+' . ((int) $today->format('j') - 1) . ' days');
            $endOfLastMonth = $firstDay->modify('-1 day');
            if ($previousLast > $endOfLastMonth) {
                $previousLast = $endOfLastMonth; // e.g. 31 March compares with all of February
            }
            return [$firstDay->format('Y-m-d'), $previousFirst->format('Y-m-d'), $previousLast->format('Y-m-d')];
        }

        $yesterday = $today->modify('-1 day')->format('Y-m-d');
        return [$today->format('Y-m-d'), $yesterday, $yesterday];
    }

    /** Best sellers by quantity, at most 10. Drinks and side dishes count too. */
    private static function topMenu(PDO $pdo, string $from): array
    {
        $stmt = $pdo->prepare("
            SELECT oi.product_id, oi.product_name, p.name AS current_name,
                   COALESCE(SUM(oi.quantity), 0) AS qty,
                   COALESCE(SUM(oi.quantity * oi.product_price), 0) AS revenue
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            JOIN transactions t ON (
                t.order_id = o.id
                OR (t.order_id IS NULL AND t.order_number = o.order_number AND DATE(t.created_at) = DATE(o.created_at))
            )
            LEFT JOIN products p ON p.id = oi.product_id
            WHERE (t.is_voided = 0 OR t.is_voided IS NULL)
              AND DATE(t.created_at) >= ?
            GROUP BY oi.product_id, oi.product_name, p.name
        ");
        $stmt->execute([$from]);

        // A renamed product appears under two names: merge them by product id
        $menus = [];
        foreach ($stmt->fetchAll() as $row) {
            $productId = (int) ($row['product_id'] ?? 0);
            $name = trim((string) ($row['current_name'] ?? ''));
            if ($name === '') {
                $name = trim((string) ($row['product_name'] ?? ''));
            }
            if ($name === '') {
                $name = 'Menu #' . $productId;
            }
            $key = $productId > 0 ? 'id:' . $productId : 'name:' . strtolower($name);

            $menus[$key] ??= ['name' => self::truncate($name, 150), 'qty' => 0, 'revenue' => 0];
            $menus[$key]['qty'] += (int) $row['qty'];
            $menus[$key]['revenue'] += (int) $row['revenue'];
        }

        $menus = array_values(array_filter($menus, static fn(array $m): bool => $m['qty'] > 0));
        usort($menus, static fn(array $a, array $b): int => [$b['qty'], $b['revenue'], $a['name']] <=> [$a['qty'], $a['revenue'], $b['name']]);

        return array_map(
            static fn(array $m): array => ['name' => $m['name'], 'qty' => $m['qty'], 'revenue' => max(0, $m['revenue'])],
            array_slice($menus, 0, self::TOP_MENU_LIMIT)
        );
    }

    /**
     * Orders per hour of the day (WIB), counted at payment time like the
     * "Jam Teramai" card. Every opening hour is listed, also those without
     * orders, so quiet hours are visible. For today, only finished hours.
     */
    private static function peakHours(PDO $pdo, string $period, string $from): array
    {
        $open = Config::int('STORE_OPEN_HOUR', self::DEFAULT_OPEN_HOUR);
        $close = Config::int('STORE_CLOSE_HOUR', self::DEFAULT_CLOSE_HOUR);
        if ($open < 0 || $close > 24 || $open >= $close) {
            $open = self::DEFAULT_OPEN_HOUR;
            $close = self::DEFAULT_CLOSE_HOUR;
        }

        $counts = array_fill_keys(range($open, $close - 1), 0);
        $stmt = $pdo->prepare("
            SELECT created_at FROM transactions
            WHERE (is_voided = 0 OR is_voided IS NULL) AND DATE(created_at) >= ?
        ");
        $stmt->execute([$from]);
        foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $createdAt) {
            $time = strtotime((string) $createdAt);
            if ($time !== false) {
                $hour = (int) date('G', $time);
                $counts[$hour] = ($counts[$hour] ?? 0) + 1;
            }
        }

        if ($period === 'today') {
            $currentHour = (int) date('G');
            $counts = array_filter($counts, static fn(int $hour): bool => $hour < $currentHour, ARRAY_FILTER_USE_KEY);
        }
        ksort($counts);

        $hours = [];
        foreach ($counts as $hour => $orders) {
            $hours[] = ['hour' => $hour, 'orders' => $orders];
        }
        return $hours;
    }

    /** Orders and revenue per sales channel. The cashier records dine_in and takeaway for now. */
    private static function salesByChannel(PDO $pdo, string $from): array
    {
        $stmt = $pdo->prepare("
            SELECT order_type, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
            FROM transactions
            WHERE (is_voided = 0 OR is_voided IS NULL) AND DATE(created_at) >= ?
            GROUP BY order_type
        ");
        $stmt->execute([$from]);

        $aliases = ['take_away' => 'takeaway', 'dinein' => 'dine_in'];
        $totals = [];
        foreach ($stmt->fetchAll() as $row) {
            $channel = str_replace(['-', ' '], '_', strtolower(trim((string) ($row['order_type'] ?? ''))));
            $channel = $aliases[$channel] ?? $channel;
            if (!in_array($channel, self::CHANNELS, true)) {
                continue;
            }
            $totals[$channel] ??= ['channel' => $channel, 'orders' => 0, 'revenue' => 0];
            $totals[$channel]['orders'] += (int) $row['orders'];
            $totals[$channel]['revenue'] += max(0, (int) $row['revenue']);
        }

        $channels = [];
        foreach (self::CHANNELS as $channel) {
            if (isset($totals[$channel])) {
                $channels[] = $totals[$channel];
            }
        }
        return $channels;
    }

    /** Ingredients at or below their minimum stock, most urgent first, at most 20. */
    private static function lowStock(PDO $pdo): array
    {
        $rows = $pdo->query("
            SELECT name, stock, min_stock
            FROM ingredients
            WHERE COALESCE(stock, 0) <= COALESCE(min_stock, 0)
            ORDER BY COALESCE(stock, 0) - COALESCE(min_stock, 0) ASC, name ASC
        ")->fetchAll();

        $items = [];
        foreach ($rows as $row) {
            $name = trim((string) ($row['name'] ?? ''));
            if ($name === '') {
                continue;
            }
            $items[] = [
                'name' => self::truncate($name, 100),
                'stock' => (int) ($row['stock'] ?? 0),
                'min_stock' => max(0, (int) ($row['min_stock'] ?? 0)),
            ];
            if (count($items) >= self::LOW_STOCK_LIMIT) {
                break;
            }
        }
        return $items;
    }

    // ------------------------------------------------------------------
    // Calling the AI service
    // ------------------------------------------------------------------

    private static function forward(string $path, array $payload): array
    {
        $key = trim(Config::get('AI_INTERNAL_KEY'));
        if ($key === '') {
            return self::failure('not_configured');
        }
        $url = rtrim(Config::get('AI_SERVICE_URL', 'http://127.0.0.1:8001'), '/') . $path;
        // Gemini may take up to 20 seconds, so wait longer than that
        $timeout = max(1, Config::int('AI_TIMEOUT_SECONDS', 30));

        if (!self::canConnect($url, min(5, $timeout))) {
            return self::failure('unreachable');
        }
        $response = self::postJson($url, $payload, $key, $timeout);
        if ($response['failure'] !== null) {
            return self::failure($response['failure']);
        }

        $body = json_decode($response['body'], true);
        if (!is_array($body) || $response['status'] < 200 || $response['status'] > 599) {
            return self::failure('invalid');
        }
        if ($response['status'] === 401) {
            // A wrong X-Internal-Key is a server setting, not the user's login
            return self::failure('rejected');
        }

        // Pass the AI service's answer on as it is, errors included: their
        // `message` is ready to show and `fallback` holds a rule-based summary
        return [$body, $response['status']];
    }

    /**
     * Whether a TCP connection to the AI service can be opened at all.
     * Checked before the request because a failed request alone cannot tell
     * "not running" from "too slow": on Windows a refused connection takes
     * about 2 seconds (Windows retries), and a host that is down only times out.
     */
    private static function canConnect(string $url, int $timeout): bool
    {
        $parts = parse_url($url);
        $host = is_array($parts) ? (string) ($parts['host'] ?? '') : '';
        if ($host === '') {
            return false;
        }
        $port = (int) ($parts['port'] ?? (strtolower((string) ($parts['scheme'] ?? 'http')) === 'https' ? 443 : 80));

        $socket = @stream_socket_client("tcp://{$host}:{$port}", $errno, $error, $timeout);
        if ($socket === false) {
            return false;
        }
        fclose($socket);
        return true;
    }

    /** @return array{status: int, body: string, failure: ?string} */
    private static function postJson(string $url, array $payload, string $key, int $timeout): array
    {
        $json = (string) json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        $headers = ['Content-Type: application/json', 'Accept: application/json', 'X-Internal-Key: ' . $key];

        if (function_exists('curl_init')) {
            $curl = curl_init($url);
            curl_setopt_array($curl, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $json,
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => min(5, $timeout),
                CURLOPT_TIMEOUT => $timeout,
            ]);
            $body = curl_exec($curl);
            if (!is_string($body)) {
                $failure = curl_errno($curl) === CURLE_OPERATION_TIMEDOUT ? 'timeout' : 'unreachable';
                return ['status' => 0, 'body' => '', 'failure' => $failure];
            }
            return ['status' => (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE), 'body' => $body, 'failure' => null];
        }

        // Without curl (the default on Windows), use PHP's built-in HTTP stream
        if (!filter_var(ini_get('allow_url_fopen'), FILTER_VALIDATE_BOOLEAN)) {
            return ['status' => 0, 'body' => '', 'failure' => 'no_http_client'];
        }
        if (str_starts_with(strtolower($url), 'https://') && !extension_loaded('openssl')) {
            return ['status' => 0, 'body' => '', 'failure' => 'no_https'];
        }
        $context = stream_context_create(['http' => [
            'method' => 'POST',
            'header' => implode("\r\n", $headers),
            'content' => $json,
            'timeout' => $timeout,
            'ignore_errors' => true, // also read 4xx/5xx bodies: they carry `fallback`
        ]]);
        error_clear_last();
        $started = microtime(true);
        $stream = @fopen($url, 'r', false, $context);
        if ($stream === false) {
            $message = strtolower((string) (error_get_last()['message'] ?? ''));
            $timedOut = str_contains($message, 'timed out') || microtime(true) - $started >= $timeout * 0.9;
            return ['status' => 0, 'body' => '', 'failure' => $timedOut ? 'timeout' : 'unreachable'];
        }
        $responseHeaders = stream_get_meta_data($stream)['wrapper_data'] ?? [];
        $body = stream_get_contents($stream);
        $timedOut = (bool) (stream_get_meta_data($stream)['timed_out'] ?? false);
        fclose($stream);

        $status = 0;
        foreach (is_array($responseHeaders) ? $responseHeaders : [] as $line) {
            if (is_string($line) && preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m) === 1) {
                $status = (int) $m[1]; // the last status line wins after redirects
            }
        }
        if ($timedOut) {
            return ['status' => 0, 'body' => '', 'failure' => 'timeout'];
        }
        if (!is_string($body) || $status === 0) {
            return ['status' => 0, 'body' => '', 'failure' => 'invalid'];
        }
        return ['status' => $status, 'body' => $body, 'failure' => null];
    }

    private static function failure(string $reason): array
    {
        [$status, $code, $message] = self::FAILURES[$reason];
        return [['error' => $code, 'message' => $message], $status];
    }

    // ------------------------------------------------------------------
    // Input helpers
    // ------------------------------------------------------------------

    private static function period(array $data): string
    {
        $period = (string) ($data['period'] ?? 'today');
        if (!in_array($period, self::PERIODS, true)) {
            throw new InvalidArgumentException('Periode harus today, 7days, atau month.', 400);
        }
        return $period;
    }

    /** Unique positive product ids from the cart, at most 50 (the contract's limit). */
    private static function productIds(mixed $value): array
    {
        $ids = [];
        foreach (is_array($value) ? $value : [] as $raw) {
            $text = is_int($raw) ? (string) $raw : (is_string($raw) ? trim($raw) : '');
            if (preg_match('/^\d{1,9}$/', $text) !== 1 || (int) $text <= 0) {
                continue; // e.g. a menu added only in this browser, unknown to the server
            }
            $id = (int) $text;
            if (!in_array($id, $ids, true)) {
                $ids[] = $id;
            }
        }
        return array_slice($ids, 0, 50);
    }

    /** Number of characters, without needing the mbstring extension. Null for invalid UTF-8. */
    private static function charCount(string $text): ?int
    {
        $count = preg_match_all('/./su', $text);
        return $count === false ? null : $count;
    }

    private static function truncate(string $text, int $maxChars): string
    {
        return preg_match('/^.{0,' . $maxChars . '}/su', $text, $m) === 1 ? $m[0] : substr($text, 0, $maxChars);
    }
}
