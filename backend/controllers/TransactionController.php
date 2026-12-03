<?php

declare(strict_types=1);

class TransactionController
{
    private static function getDateFilter(string $period): ?string
    {
        return match ($period) {
            'today' => date('Y-m-d'),
            '7days' => date('Y-m-d', strtotime('-6 days')),
            'month' => date('Y-m-01'),
            default => null,
        };
    }

    public static function getTransactions(PDO $pdo, string $period = 'today'): array
    {
        $startDate = self::getDateFilter($period);
        if ($startDate !== null) {
            $stmt = $pdo->prepare("
                SELECT * FROM transactions
                WHERE DATE(created_at) >= ?
                ORDER BY created_at DESC
            ");
            $stmt->execute([$startDate]);
        } else {
            $stmt = $pdo->query("SELECT * FROM transactions ORDER BY created_at DESC");
        }
        $transactions = $stmt->fetchAll();

        if (empty($transactions)) {
            return [];
        }

        $result = [];
        $itemStmt = $pdo->prepare("
            SELECT oi.*
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            WHERE o.order_number = ? AND DATE(o.created_at) = DATE(?)
            ORDER BY oi.id ASC
        ");

        $fallbackStmt = $pdo->prepare("
            SELECT oi.*
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            WHERE o.order_number = ?
            ORDER BY oi.id ASC
        ");

        $byOrderIdStmt = $pdo->prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC");

        foreach ($transactions as $t) {
            $orderNum = (int) $t['order_number'];
            $created = (string) $t['created_at'];
            $linkedOrderId = (string) ($t['order_id'] ?? '');

            if ($linkedOrderId !== '') {
                // Newer transactions store their order id directly
                $byOrderIdStmt->execute([$linkedOrderId]);
                $items = $byOrderIdStmt->fetchAll();
            } else {
                // Legacy rows: match by order number on the same day
                $itemStmt->execute([$orderNum, $created]);
                $items = $itemStmt->fetchAll();
                if (empty($items)) {
                    $fallbackStmt->execute([$orderNum]);
                    $items = $fallbackStmt->fetchAll();
                }
            }

            $formattedItems = array_map(static fn(array $i) => [
                'id' => (int) $i['id'],
                'product_id' => (int) $i['product_id'],
                'product_name' => (string) $i['product_name'],
                'product_price' => (int) $i['product_price'],
                'quantity' => (int) $i['quantity'],
                'note' => (string) ($i['note'] ?? ''),
            ], $items);

            $result[] = [
                'id' => (string) $t['id'],
                'order_id' => $linkedOrderId !== '' ? $linkedOrderId : null,
                'order_number' => $orderNum,
                'order_type' => (string) ($t['order_type'] ?? 'dine_in'),
                'total' => (int) $t['total'],
                'payment_method' => (string) ($t['payment_method'] ?? 'cash'),
                'cash_received' => $t['cash_received'] !== null ? (int) $t['cash_received'] : null,
                'change_amount' => (int) ($t['change_amount'] ?? 0),
                'is_voided' => (int) ($t['is_voided'] ?? 0),
                'void_reason' => $t['void_reason'] ?? null,
                'voided_at' => $t['voided_at'] ?? null,
                'customer_note' => $t['customer_note'] ?? null,
                'created_at' => $t['created_at'] ?? null,
                'items' => $formattedItems,
            ];
        }

        return $result;
    }

    public static function voidTransaction(PDO $pdo, string $id, array $data = []): array
    {
        $pdo->beginTransaction();
        try {
            $check = $pdo->prepare("SELECT * FROM transactions WHERE id = ? LIMIT 1");
            $check->execute([$id]);
            $tx = $check->fetch();
            if (!$tx) {
                throw new RuntimeException("Transaction {$id} not found", 404);
            }

            if ((int) ($tx['is_voided'] ?? 0) === 1) {
                throw new InvalidArgumentException("Transaction {$id} is already voided", 400);
            }

            $orderNum = (int) $tx['order_number'];
            $created = (string) $tx['created_at'];
            $linkedOrderId = (string) ($tx['order_id'] ?? '');

            // Find items for this transaction
            if ($linkedOrderId !== '') {
                $itemStmt = $pdo->prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?");
                $itemStmt->execute([$linkedOrderId]);
                $items = $itemStmt->fetchAll();
            } else {
                $itemStmt = $pdo->prepare("
                    SELECT oi.product_id, oi.quantity
                    FROM order_items oi
                    JOIN orders o ON oi.order_id = o.id
                    WHERE o.order_number = ? AND DATE(o.created_at) = DATE(?)
                ");
                $itemStmt->execute([$orderNum, $created]);
                $items = $itemStmt->fetchAll();

                if (empty($items)) {
                    $itemFallback = $pdo->prepare("
                        SELECT oi.product_id, oi.quantity
                        FROM order_items oi
                        JOIN orders o ON oi.order_id = o.id
                        WHERE o.order_number = ?
                    ");
                    $itemFallback->execute([$orderNum]);
                    $items = $itemFallback->fetchAll();
                }
            }

            // Restore ingredient stock based on recipes
            $recipeStmt = $pdo->prepare("SELECT ingredient_id, amount FROM product_recipes WHERE product_id = ?");
            $restoreStmt = $pdo->prepare("UPDATE ingredients SET stock = stock + ? WHERE id = ?");

            foreach ($items as $item) {
                $pId = (int) $item['product_id'];
                $qty = (int) $item['quantity'];

                $recipeStmt->execute([$pId]);
                $recipes = $recipeStmt->fetchAll();

                foreach ($recipes as $r) {
                    $ingId = (int) $r['ingredient_id'];
                    $amountToRestore = ((int) $r['amount']) * $qty;
                    $restoreStmt->execute([$amountToRestore, $ingId]);
                }
            }

            $voidReason = trim((string) ($data['void_reason'] ?? $data['reason'] ?? 'Voided by cashier'));
            $voidStmt = $pdo->prepare("
                UPDATE transactions
                SET is_voided = 1, void_reason = ?, voided_at = ?
                WHERE id = ?
            ");
            $voidStmt->execute([$voidReason, date('Y-m-d H:i:s'), $id]);

            // Update matching orders to cancelled
            if ($linkedOrderId !== '') {
                $cancelStmt = $pdo->prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?");
                $cancelStmt->execute([$linkedOrderId]);
            } else {
                $cancelStmt = $pdo->prepare("
                    UPDATE orders
                    SET status = 'cancelled'
                    WHERE order_number = ? AND DATE(created_at) = DATE(?)
                ");
                $cancelStmt->execute([$orderNum, $created]);
            }

            $pdo->commit();

            $fetch = $pdo->prepare("SELECT * FROM transactions WHERE id = ? LIMIT 1");
            $fetch->execute([$id]);
            return $fetch->fetch() ?: [];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public static function getSummary(PDO $pdo, string $period = 'today'): array
    {
        return ['period' => $period] + self::getKpi($pdo, self::getDateFilter($period), null);
    }

    /**
     * Sales figures between two dates (Y-m-d, inclusive; null = no limit).
     * Voided transactions are left out of every figure except void_count.
     * Shared by /api/reports/summary and the AI summary so both show the same numbers.
     */
    public static function getKpi(PDO $pdo, ?string $from, ?string $to): array
    {
        [$where, $params] = self::dateWhere('created_at', $from, $to);
        $stmt = $pdo->prepare("
            SELECT
                COALESCE(SUM(total), 0) AS total_omset,
                COUNT(*) AS order_count
            FROM transactions
            WHERE (is_voided = 0 OR is_voided IS NULL){$where}
        ");
        $stmt->execute($params);
        $row = $stmt->fetch();

        $totalOmset = (int) ($row['total_omset'] ?? 0);
        $orderCount = (int) ($row['order_count'] ?? 0);
        $avgOrder = $orderCount > 0 ? (int) round($totalOmset / $orderCount) : 0;

        [$tWhere, $tParams] = self::dateWhere('t.created_at', $from, $to);
        $pStmt = $pdo->prepare("
            SELECT COALESCE(SUM(oi.quantity), 0) AS portions_sold
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            JOIN transactions t ON (
                t.order_id = o.id
                OR (t.order_id IS NULL AND t.order_number = o.order_number AND DATE(t.created_at) = DATE(o.created_at))
            )
            WHERE (t.is_voided = 0 OR t.is_voided IS NULL){$tWhere}
        ");
        $pStmt->execute($tParams);
        $portionsSold = (int) ($pStmt->fetch()['portions_sold'] ?? 0);

        $vStmt = $pdo->prepare("SELECT COUNT(*) AS void_count FROM transactions WHERE is_voided = 1{$where}");
        $vStmt->execute($params);
        $voidCount = (int) ($vStmt->fetch()['void_count'] ?? 0);

        return [
            'total_omset' => $totalOmset,
            'order_count' => $orderCount,
            'portions_sold' => $portionsSold,
            'avg_order' => $avgOrder,
            'void_count' => $voidCount,
        ];
    }

    /** SQL condition (starting with AND) and parameters limiting a timestamp column to whole days. */
    private static function dateWhere(string $column, ?string $from, ?string $to): array
    {
        $sql = '';
        $params = [];
        if ($from !== null) {
            $sql .= " AND DATE({$column}) >= ?";
            $params[] = $from;
        }
        if ($to !== null) {
            $sql .= " AND DATE({$column}) <= ?";
            $params[] = $to;
        }
        return [$sql, $params];
    }
}
