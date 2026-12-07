<?php

declare(strict_types=1);

class AuthController
{
    private const TOKEN_LIFETIME_DAYS = 30;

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

        // Times are computed in PHP so the same SQL works on MySQL and SQLite
        $now = time();
        $insert = $pdo->prepare("INSERT INTO user_tokens (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)");
        $insert->execute([
            $token,
            $userId,
            date('Y-m-d H:i:s', $now),
            date('Y-m-d H:i:s', $now + self::TOKEN_LIFETIME_DAYS * 86400),
        ]);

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
        $cleanToken = self::cleanToken($token);
        if ($cleanToken === '') {
            throw new RuntimeException('Unauthorized: Token required', 401);
        }

        $user = self::findUserByToken($pdo, $cleanToken);
        if ($user === null) {
            throw new RuntimeException('Unauthorized: Invalid or expired token', 401);
        }

        return $user;
    }

    /**
     * Returns the logged-in user of a request, or stops it with 401 (no valid
     * token) or 403 (role not allowed). An empty $roles allows every role.
     */
    public static function requireUser(PDO $pdo, ?string $token, array $roles = []): array
    {
        $user = self::findUserByToken($pdo, self::cleanToken((string) $token));
        if ($user === null) {
            throw new RuntimeException('Sesi login tidak valid atau sudah berakhir. Silakan login ulang.', 401);
        }

        if ($roles !== [] && !in_array(strtolower($user['role']), $roles, true)) {
            throw new RuntimeException('Fitur ini hanya untuk pemilik warung.', 403);
        }

        return $user;
    }

    private static function cleanToken(string $token): string
    {
        $cleanToken = trim($token);
        if (str_starts_with(strtolower($cleanToken), 'bearer ')) {
            $cleanToken = trim(substr($cleanToken, 7));
        }
        return $cleanToken;
    }

    private static function findUserByToken(PDO $pdo, string $token): ?array
    {
        if ($token === '') {
            return null;
        }
        if (isset(self::$sessions[$token])) {
            return self::$sessions[$token];
        }

        self::ensureTokenTable($pdo);
        $stmt = $pdo->prepare("
            SELECT u.id, u.name, u.username, u.role
            FROM user_tokens t
            JOIN users u ON u.id = t.user_id
            WHERE t.token = ?
              AND (t.expires_at IS NULL OR t.expires_at > ?)
            LIMIT 1
        ");
        $stmt->execute([$token, date('Y-m-d H:i:s')]);
        $user = $stmt->fetch();

        if (!$user) {
            return null;
        }

        $userData = [
            'id' => (int) $user['id'],
            'name' => (string) $user['name'],
            'username' => (string) $user['username'],
            'role' => (string) ($user['role'] ?? 'owner'),
        ];

        self::$sessions[$token] = $userData;

        return $userData;
    }
}
