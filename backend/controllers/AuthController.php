<?php

declare(strict_types=1);

class AuthController
{
    private static array $sessions = [];

    private static function ensureTokenTable(PDO $pdo): void
    {
        $pdo->exec("CREATE TABLE IF NOT EXISTS user_tokens (
            token VARCHAR(128) PRIMARY KEY,
            user_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            expires_at DATETIME NULL
        )");
    }

    public static function login(PDO $pdo, array $data): array
    {
        self::ensureTokenTable($pdo);

        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        if ($username === '' || $password === '') {
            throw new InvalidArgumentException('Username and password are required', 400);
        }

        $stmt = $pdo->prepare("SELECT id, name, username, password_hash, role FROM users WHERE username = ? LIMIT 1");
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            throw new RuntimeException('Invalid username or password', 401);
        }

        $token = bin2hex(random_bytes(32));
        $userId = (int) $user['id'];

        // Persist token in database
        $insert = $pdo->prepare("INSERT INTO user_tokens (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))");
        try {
            $insert->execute([$token, $userId]);
        } catch (PDOException $e) {
            // MySQL fallback for datetime syntax
            $insertMysql = $pdo->prepare("INSERT INTO user_tokens (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))");
            $insertMysql->execute([$token, $userId]);
        }

        $userData = [
            'id' => $userId,
            'name' => (string) $user['name'],
            'username' => (string) $user['username'],
            'role' => (string) ($user['role'] ?? 'owner'),
        ];

        self::$sessions[$token] = $userData;

        return [
            'token' => $token,
            'user' => $userData,
        ];
    }

    public static function me(PDO $pdo, string $token): array
    {
        self::ensureTokenTable($pdo);

        $cleanToken = trim($token);
        if (str_starts_with(strtolower($cleanToken), 'bearer ')) {
            $cleanToken = trim(substr($cleanToken, 7));
        }

        if ($cleanToken === '') {
            throw new RuntimeException('Unauthorized: Token required', 401);
        }

        if (isset(self::$sessions[$cleanToken])) {
            return self::$sessions[$cleanToken];
        }

        $stmt = $pdo->prepare("
            SELECT u.id, u.name, u.username, u.role
            FROM user_tokens t
            JOIN users u ON u.id = t.user_id
            WHERE t.token = ?
            LIMIT 1
        ");
        $stmt->execute([$cleanToken]);
        $user = $stmt->fetch();

        if (!$user) {
            throw new RuntimeException('Unauthorized: Invalid or expired token', 401);
        }

        $userData = [
            'id' => (int) $user['id'],
            'name' => (string) $user['name'],
            'username' => (string) $user['username'],
            'role' => (string) ($user['role'] ?? 'owner'),
        ];

        self::$sessions[$cleanToken] = $userData;

        return $userData;
    }
}
