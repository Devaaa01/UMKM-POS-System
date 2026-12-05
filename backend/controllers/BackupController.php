<?php

declare(strict_types=1);

class BackupController
{
    private const TABLES = [
        'categories',
        'ingredients',
        'products',
        'product_recipes',
        'orders',
        'order_items',
        'transactions',
    ];

    public static function export(PDO $pdo): array
    {
        $backup = [
            'version' => '1.0',
            'exported_at' => date('c'),
            'tables' => [],
        ];

        foreach (self::TABLES as $table) {
            $stmt = $pdo->query("SELECT * FROM {$table}");
            $rows = $stmt->fetchAll();
            $backup['tables'][$table] = $rows;
            $backup[$table] = $rows;
        }

        return $backup;
    }

    public static function restore(PDO $pdo, array $data): array
    {
        $tablesData = $data['tables'] ?? $data['data'] ?? $data;
        if (!is_array($tablesData)) {
            throw new InvalidArgumentException('Invalid backup payload', 400);
        }
        // Checked before anything is deleted: an incomplete file must not wipe the data
        foreach (self::TABLES as $table) {
            if (!is_array($tablesData[$table] ?? null)) {
                throw new InvalidArgumentException("Backup tidak lengkap: tabel {$table} tidak ada. Data lama tidak diubah.", 400);
            }
        }
        if ($tablesData['products'] === []) {
            throw new InvalidArgumentException('Backup tidak berisi menu. Data lama tidak diubah.', 400);
        }

        $isSqlite = ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite');

        $pdo->beginTransaction();
        try {
            if ($isSqlite) {
                $pdo->exec("PRAGMA foreign_keys = OFF");
            } else {
                $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
            }

            // Clear existing data in reverse order
            $reversed = array_reverse(self::TABLES);
            foreach ($reversed as $table) {
                $pdo->exec("DELETE FROM {$table}");
            }

            $insertedCounts = [];

            // Insert new data in forward order
            foreach (self::TABLES as $table) {
                $rows = $tablesData[$table] ?? [];
                if (!is_array($rows) || empty($rows)) {
                    $insertedCounts[$table] = 0;
                    continue;
                }

                $count = 0;
                foreach ($rows as $row) {
                    if (!is_array($row) || empty($row)) {
                        continue;
                    }
                    $cols = array_keys($row);
                    // Column names go into the SQL text, so only plain names are allowed
                    foreach ($cols as $col) {
                        if (preg_match('/^[a-z_]+$/', (string) $col) !== 1) {
                            throw new InvalidArgumentException("Backup tidak valid: nama kolom di tabel {$table}", 400);
                        }
                    }
                    $colNames = implode(',', array_map(static fn($c) => "`{$c}`", $cols));
                    $placeholders = implode(',', array_fill(0, count($cols), '?'));
                    $sql = "INSERT INTO `{$table}` ({$colNames}) VALUES ({$placeholders})";
                    $stmt = $pdo->prepare($sql);
                    $stmt->execute(array_values($row));
                    $count++;
                }
                $insertedCounts[$table] = $count;
            }

            if ($isSqlite) {
                $pdo->exec("PRAGMA foreign_keys = ON");
            } else {
                $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
            }

            $pdo->commit();

            return [
                'success' => true,
                'message' => 'Database restored successfully',
                'counts' => $insertedCounts,
            ];
        } catch (Throwable $e) {
            if ($isSqlite) {
                $pdo->exec("PRAGMA foreign_keys = ON");
            } else {
                $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
            }

            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
