<?php

/**
 * Stand-in for the AI service (ai-service/), used by tests/ai_test.php.
 * Run with: php -S 127.0.0.1:PORT mock_ai_service.php
 *
 * The test writes the next behaviour to the file in MOCK_AI_CONTROL,
 * for example {"mode": "rate_limited"}, and reads every request this mock
 * received from the file in MOCK_AI_LOG.
 */

declare(strict_types=1);

$controlFile = (string) getenv('MOCK_AI_CONTROL');
$logFile = (string) getenv('MOCK_AI_LOG');

$control = json_decode((string) @file_get_contents($controlFile), true);
$control = is_array($control) ? $control : [];
$mode = (string) ($control['mode'] ?? 'ok');

$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$raw = (string) file_get_contents('php://input');

$log = json_decode((string) @file_get_contents($logFile), true);
$log = is_array($log) ? $log : [];
$log[] = [
    'path' => $path,
    'key' => $_SERVER['HTTP_X_INTERNAL_KEY'] ?? null,
    'body' => json_decode($raw, true),
    'raw' => $raw,
];
file_put_contents($logFile, json_encode($log, JSON_UNESCAPED_UNICODE));

header('Content-Type: application/json');

$answer = [
    'summary' => 'Ringkasan dari mock.',
    'highlights' => ['Sorotan dari mock.'],
    'recommendations' => [],
    'spoken_summary' => 'Ringkasan dari mock.',
    'in_scope' => true,
    'source' => 'gemini',
    'model' => 'mock',
    'generated_at' => date('c'),
];

function reply(int $status, mixed $body): void
{
    http_response_code($status);
    echo is_string($body) ? $body : json_encode($body, JSON_UNESCAPED_UNICODE);
}

switch ($mode) {
    case 'slow':
        sleep((int) ($control['seconds'] ?? 4));
        reply(200, $answer);
        break;
    case 'rate_limited':
        reply(429, [
            'error' => 'rate_limited',
            'message' => 'Kuota asisten AI sedang habis. Berikut ringkasan otomatis sementara.',
            'fallback' => array_merge($answer, ['source' => 'rule_based', 'model' => null]),
        ]);
        break;
    case 'unauthorized':
        reply(401, ['error' => 'unauthorized', 'message' => 'Akses ke asisten AI ditolak.']);
        break;
    case 'invalid_request':
        reply(422, ['error' => 'invalid_request', 'message' => 'Data yang dikirim ke asisten AI tidak sesuai format.']);
        break;
    case 'not_json':
        reply(500, '<html>Internal Server Error</html>');
        break;
    default:
        if ($path === '/v1/recommendations') {
            reply(200, [
                'items' => $control['items'] ?? [['product_id' => 19, 'score' => 0.6]],
                'strategy' => 'co_occurrence',
                'generated_at' => date('c'),
            ]);
        } else {
            reply(200, $answer);
        }
}
