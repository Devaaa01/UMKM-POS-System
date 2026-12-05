<?php

declare(strict_types=1);

class OrderController
{
    // Delivery apps collect the money themselves, so it never reaches the cash drawer or QRIS
    private const APP_CHANNELS = ['grabfood', 'shopeefood', 'gofood'];
    private const ORDER_TYPES = ['dine_in', 'takeaway', 'whatsapp', 'grabfood', 'shopeefood', 'gofood'];
    private const OFFLINE_DAYS = 7;

    public static function getOrders(PDO $pdo, string $status = 'active'): array
    {
        if ($status === 'completed') {
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE status = 'completed' ORDER BY completed_at DESC");
            $stmt->execute();
        } elseif ($status === 'all') {
            $stmt = $pdo->query("SELECT * FROM orders ORDER BY created_at DESC");
        } elseif ($status === 'unpaid') {
            // Open bills: orders already in the kitchen queue but not paid yet
            // (still cooking or already served).
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE payment_status = 'unpaid' AND status <> 'cancelled' ORDER BY created_at ASC");
            $stmt->execute();
        } elseif ($status === 'board') {
            // Everything the queue page shows: orders still cooking, open bills,
            // and today's served / delivered orders.
            $stmt = $pdo->prepare("
                SELECT * FROM orders
                WHERE status <> 'cancelled'
                  AND (status = 'active' OR payment_status = 'unpaid' OR DATE(created_at) = CURDATE())
                ORDER BY created_at ASC
            ");
            $stmt->execute();
        } else {
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE status = ? ORDER BY created_at ASC");
            $stmt->execute([$status]);
        }

        return self::formatOrders($pdo, $stmt->fetchAll());
    }

    private static function formatOrders(PDO $pdo, array $orders): array
    {
        if (empty($orders)) {
            return [];
        }

        $orderIds = array_column($orders, 'id');
        $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
        $itemStmt = $pdo->prepare("SELECT * FROM order_items WHERE order_id IN ({$placeholders}) ORDER BY id ASC");
        $itemStmt->execute($orderIds);
        $itemRows = $itemStmt->fetchAll();

        $itemMap = [];
        foreach ($itemRows as $item) {
            $oId = (string) $item['order_id'];
            $itemMap[$oId][] = [
                'id' => (int) $item['id'],
                'order_id' => $oId,
                'product_id' => (int) $item['product_id'],
                'product_name' => (string) $item['product_name'],
                'product_price' => (int) $item['product_price'],
                'quantity' => (int) $item['quantity'],
                'note' => (string) ($item['note'] ?? ''),
            ];
        }

        return array_map(static fn(array $o) => [
            'id' => (string) $o['id'],
            'order_number' => (int) $o['order_number'],
            'order_type' => (string) ($o['order_type'] ?? 'dine_in'),
            'total' => (int) $o['total'],
            'payment_method' => isset($o['payment_method']) ? (string) $o['payment_method'] : null,
            'payment_status' => (string) ($o['payment_status'] ?? 'paid'),
            'status' => (string) ($o['status'] ?? 'active'),
            'customer_note' => (string) ($o['customer_note'] ?? ''),
            'created_at' => $o['created_at'] ?? null,
            'completed_at' => $o['completed_at'] ?? null,
            'items' => $itemMap[(string) $o['id']] ?? [],
        ], $orders);
    }

    private static function findOrder(PDO $pdo, string $id): ?array
    {
        $stmt = $pdo->prepare("SELECT * FROM orders WHERE id = ? LIMIT 1");
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row ? self::formatOrders($pdo, [$row])[0] : null;
    }

    /** An id made by the app (so a resent request can be recognised), or null if none was sent. */
    private static function clientId(array $data, string $field, string $prefix): ?string
    {
        $id = (string) ($data[$field] ?? '');
        if ($id === '') {
            return null;
        }
        if (preg_match('/^' . $prefix . '-[A-Za-z0-9]{6,40}$/', $id) !== 1) {
            throw new InvalidArgumentException("Invalid {$field}", 400);
        }
        return $id;
    }

    /** An offline action keeps the time it happened (up to OFFLINE_DAYS back), otherwise it is now. */
    private static function eventTime(mixed $value): string
    {
        $now = time();
        $time = is_string($value) ? strtotime($value) : false;
        if ($time === false || $time > $now + 60 || $time < $now - self::OFFLINE_DAYS * 86400) {
            $time = $now;
        }
        return date('Y-m-d H:i:s', $time);
    }

    /**
     * Validates payment input against the bill total.
     * Returns [paymentMethod, cashReceived, changeAmount].
     */
    private static function resolvePayment(array $data, int $total, string $orderType): array
    {
        $paymentMethod = strtolower((string) ($data['payment_method'] ?? 'cash'));
        if (!in_array($paymentMethod, ['cash', 'qris', 'platform'], true)) {
            throw new InvalidArgumentException('Unknown payment_method', 400);
        }
        if (($paymentMethod === 'platform') !== in_array($orderType, self::APP_CHANNELS, true)) {
            throw new InvalidArgumentException("payment_method {$paymentMethod} is not allowed for {$orderType}", 400);
        }
        $cashReceived = isset($data['cash_received']) ? (int) $data['cash_received'] : null;
        $changeAmount = 0;

        if ($paymentMethod === 'cash') {
            if ($cashReceived === null || $cashReceived < $total) {
                throw new InvalidArgumentException("Cash received ({$cashReceived}) is less than total ({$total})", 400);
            }
            $changeAmount = $cashReceived - $total;
        } else {
            $cashReceived = $paymentMethod === 'platform' ? $total : ($cashReceived ?? $total);
        }

        return [$paymentMethod, $cashReceived, $changeAmount];
    }

    private static function insertTransaction(
        PDO $pdo,
        string $orderId,
        int $orderNumber,
        string $orderType,
        int $total,
        string $paymentMethod,
        ?int $cashReceived,
        int $changeAmount,
        string $customerNote,
        ?string $txId,
        string $createdAt
    ): array {
        $txId ??= 'TX-' . time() . '-' . $orderNumber;
        $insTx = $pdo->prepare("
            INSERT INTO transactions (id, order_id, order_number, order_type, total, payment_method, cash_received, change_amount, customer_note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $insTx->execute([$txId, $orderId, $orderNumber, $orderType, $total, $paymentMethod, $cashReceived, $changeAmount, $customerNote, $createdAt]);

        return [
            'id' => $txId,
            'order_id' => $orderId,
            'order_number' => $orderNumber,
            'order_type' => $orderType,
            'total' => $total,
            'payment_method' => $paymentMethod,
            'cash_received' => $cashReceived,
            'change_amount' => $changeAmount,
            'customer_note' => $customerNote,
        ];
    }

    /**
     * Creates a kitchen order and deducts ingredient stock.
     * - Default: paid immediately (payment_method + cash_received), creates a transaction.
     * - With "pay_later": true the order enters the queue as unpaid (open bill)
     *   and is paid later via POST /api/orders/:id/pay.
     */
    public static function createOrder(PDO $pdo, array $data): array
    {
        $items = $data['items'] ?? [];
        if (!is_array($items) || empty($items)) {
            throw new InvalidArgumentException('Order must contain at least one item', 400);
        }

        $payLater = filter_var($data['pay_later'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $orderType = (string) ($data['order_type'] ?? 'dine_in');
        if (!in_array($orderType, self::ORDER_TYPES, true)) {
            throw new InvalidArgumentException('Unknown order_type', 400);
        }
        $clientId = self::clientId($data, 'client_id', 'Q-C');
        // The app resends orders after a lost connection: the same id must not create a second one
        if ($clientId !== null && ($existing = self::findOrder($pdo, $clientId)) !== null) {
            return ['order' => $existing, 'transaction' => null];
        }
        $createdAt = self::eventTime($data['created_at'] ?? null);

        $pdo->beginTransaction();
        try {
            // 1. Resolve products and recipe requirements
            $resolvedItems = [];
            $totalAmount = 0;
            $requiredIngredients = [];

            foreach ($items as $item) {
                $pId = (int) ($item['product_id'] ?? 0);
                $qty = max(1, (int) ($item['quantity'] ?? 1));
                $note = trim((string) ($item['note'] ?? ''));

                $pStmt = $pdo->prepare("SELECT id, name, price, is_available FROM products WHERE id = ? LIMIT 1");
                $pStmt->execute([$pId]);
                $prod = $pStmt->fetch();
                if (!$prod) {
                    throw new RuntimeException("Product with ID {$pId} not found", 404);
                }

                // Name and price always come from the database, never from the client
                $pName = (string) $prod['name'];
                $pPrice = (int) $prod['price'];
                $totalAmount += ($pPrice * $qty);

                $resolvedItems[] = [
                    'product_id' => $pId,
                    'product_name' => $pName,
                    'product_price' => $pPrice,
                    'quantity' => $qty,
                    'note' => $note,
                ];

                $rStmt = $pdo->prepare("SELECT ingredient_id, amount FROM product_recipes WHERE product_id = ?");
                $rStmt->execute([$pId]);
                $recipes = $rStmt->fetchAll();

                foreach ($recipes as $r) {
                    $ingId = (int) $r['ingredient_id'];
                    $need = ((int) $r['amount']) * $qty;
                    $requiredIngredients[$ingId] = ($requiredIngredients[$ingId] ?? 0) + $need;
                }
            }

            $orderTotal = $totalAmount;
            $paymentMethod = null;
            $cashReceived = null;
            $changeAmount = 0;
            if (!$payLater) {
                [$paymentMethod, $cashReceived, $changeAmount] = self::resolvePayment($data, $orderTotal, $orderType);
            }

            // 2. Validate ingredient stock
            foreach ($requiredIngredients as $ingId => $needed) {
                $ingStmt = $pdo->prepare("SELECT id, name, stock FROM ingredients WHERE id = ? LIMIT 1");
                $ingStmt->execute([$ingId]);
                $ing = $ingStmt->fetch();
                if (!$ing) {
                    throw new RuntimeException("Ingredient ID {$ingId} not found", 400);
                }
                $currentStock = (int) $ing['stock'];
                if ($currentStock < $needed) {
                    throw new InvalidArgumentException("Insufficient stock for '{$ing['name']}': need {$needed}, available {$currentStock}", 400);
                }
            }

            // 3. Sequential daily order number. Counts orders (not transactions)
            //    so unpaid orders also get a unique number.
            $numStmt = $pdo->prepare("SELECT COUNT(*) AS cnt FROM orders WHERE DATE(created_at) = ?");
            $numStmt->execute([substr($createdAt, 0, 10)]);
            $orderNumber = ((int) $numStmt->fetch()['cnt']) + 1;

            $orderId = $clientId ?? 'Q-' . uniqid();
            $customerNote = trim((string) ($data['customer_note'] ?? ''));

            // 4. Insert into orders
            $insOrder = $pdo->prepare("
                INSERT INTO orders (id, order_number, order_type, total, payment_method, payment_status, status, customer_note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
            ");
            $insOrder->execute([
                $orderId,
                $orderNumber,
                $orderType,
                $orderTotal,
                $paymentMethod,
                $payLater ? 'unpaid' : 'paid',
                $customerNote,
                $createdAt,
            ]);

            // 5. Insert order_items
            $insItem = $pdo->prepare("
                INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity, note)
                VALUES (?, ?, ?, ?, ?, ?)
            ");
            foreach ($resolvedItems as $ri) {
                $insItem->execute([$orderId, $ri['product_id'], $ri['product_name'], $ri['product_price'], $ri['quantity'], $ri['note']]);
            }

            // 6. Insert transaction (only when paid now)
            $transaction = null;
            if (!$payLater) {
                $transaction = self::insertTransaction(
                    $pdo,
                    $orderId,
                    $orderNumber,
                    $orderType,
                    $orderTotal,
                    (string) $paymentMethod,
                    $cashReceived,
                    $changeAmount,
                    $customerNote,
                    null,
                    $createdAt
                );
            }

            // 7. Deduct ingredients
            $deductStmt = $pdo->prepare("UPDATE ingredients SET stock = stock - ? WHERE id = ?");
            foreach ($requiredIngredients as $ingId => $needed) {
                $deductStmt->execute([$needed, $ingId]);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        return [
            'order' => self::findOrder($pdo, $orderId),
            'transaction' => $transaction,
        ];
    }

    /**
     * Pays an open bill: records the transaction and marks the order as paid.
     */
    public static function payOrder(PDO $pdo, string $id, array $data): array
    {
        $txId = self::clientId($data, 'client_tx_id', 'TX-C');
        $paidAt = self::eventTime($data['paid_at'] ?? null);
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE id = ? LIMIT 1");
            $stmt->execute([$id]);
            $order = $stmt->fetch();
            if (!$order) {
                throw new RuntimeException("Order {$id} not found", 404);
            }
            if (($order['status'] ?? '') === 'cancelled') {
                throw new InvalidArgumentException("Order {$id} has been cancelled", 400);
            }
            if (($order['payment_status'] ?? 'paid') !== 'unpaid') {
                throw new InvalidArgumentException("Order {$id} is already paid", 400);
            }

            $total = (int) $order['total'];
            [$paymentMethod, $cashReceived, $changeAmount] = self::resolvePayment($data, $total, (string) ($order['order_type'] ?? 'dine_in'));

            // Guarded update so the same bill can never be paid twice.
            // An order waiting at the cashier ('billing') returns to 'delivered' once paid.
            $upd = $pdo->prepare("
                UPDATE orders
                SET payment_status = 'paid',
                    payment_method = ?,
                    status = CASE WHEN status = 'billing' THEN 'delivered' ELSE status END
                WHERE id = ? AND payment_status = 'unpaid' AND status <> 'cancelled'
            ");
            $upd->execute([$paymentMethod, $id]);
            if ($upd->rowCount() !== 1) {
                throw new InvalidArgumentException("Order {$id} is already paid", 400);
            }

            $transaction = self::insertTransaction(
                $pdo,
                $id,
                (int) $order['order_number'],
                (string) ($order['order_type'] ?? 'dine_in'),
                $total,
                $paymentMethod,
                $cashReceived,
                $changeAmount,
                (string) ($order['customer_note'] ?? ''),
                $txId,
                $paidAt
            );

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        return [
            'order' => self::findOrder($pdo, $id),
            'transaction' => $transaction,
        ];
    }

    /**
     * Cancels an unpaid order and returns its ingredients to stock.
     * Paid orders must be voided through their transaction instead.
     */
    public static function cancelOrder(PDO $pdo, string $id): array
    {
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE id = ? LIMIT 1");
            $stmt->execute([$id]);
            $order = $stmt->fetch();
            if (!$order) {
                throw new RuntimeException("Order {$id} not found", 404);
            }
            if (($order['status'] ?? '') === 'cancelled') {
                throw new InvalidArgumentException("Order {$id} is already cancelled", 400);
            }
            if (($order['payment_status'] ?? 'paid') !== 'unpaid') {
                throw new InvalidArgumentException("Order {$id} is already paid, void its transaction instead", 400);
            }

            $upd = $pdo->prepare("
                UPDATE orders SET status = 'cancelled'
                WHERE id = ? AND payment_status = 'unpaid' AND status <> 'cancelled'
            ");
            $upd->execute([$id]);
            if ($upd->rowCount() !== 1) {
                throw new InvalidArgumentException("Order {$id} can no longer be cancelled", 400);
            }

            // Restore the ingredient stock deducted when the order was placed
            $itemStmt = $pdo->prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?");
            $itemStmt->execute([$id]);
            $recipeStmt = $pdo->prepare("SELECT ingredient_id, amount FROM product_recipes WHERE product_id = ?");
            $restoreStmt = $pdo->prepare("UPDATE ingredients SET stock = stock + ? WHERE id = ?");

            foreach ($itemStmt->fetchAll() as $item) {
                $recipeStmt->execute([(int) $item['product_id']]);
                foreach ($recipeStmt->fetchAll() as $r) {
                    $restoreStmt->execute([((int) $r['amount']) * ((int) $item['quantity']), (int) $r['ingredient_id']]);
                }
            }

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        return self::findOrder($pdo, $id) ?? ['id' => $id, 'status' => 'cancelled'];
    }

    public static function completeOrder(PDO $pdo, string $id): array
    {
        $check = $pdo->prepare("SELECT id FROM orders WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        if (!$check->fetch()) {
            throw new RuntimeException("Order {$id} not found", 404);
        }

        // COALESCE keeps the original finish time when a delivered order is moved back
        $stmt = $pdo->prepare("UPDATE orders SET status = 'completed', completed_at = COALESCE(completed_at, ?) WHERE id = ?");
        $stmt->execute([date('Y-m-d H:i:s'), $id]);

        return self::findOrder($pdo, $id) ?? ['id' => $id, 'status' => 'completed'];
    }

    /**
     * Marks an order as delivered to the customer (after the kitchen finished it).
     */
    public static function deliverOrder(PDO $pdo, string $id): array
    {
        $check = $pdo->prepare("SELECT status FROM orders WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $order = $check->fetch();
        if (!$order) {
            throw new RuntimeException("Order {$id} not found", 404);
        }
        if (($order['status'] ?? '') === 'cancelled') {
            throw new InvalidArgumentException("Order {$id} has been cancelled", 400);
        }

        $stmt = $pdo->prepare("UPDATE orders SET status = 'delivered', completed_at = COALESCE(completed_at, ?) WHERE id = ?");
        $stmt->execute([date('Y-m-d H:i:s'), $id]);

        return self::findOrder($pdo, $id) ?? ['id' => $id, 'status' => 'delivered'];
    }

    /**
     * "Lanjut Pembayaran": sends a delivered, unpaid order to the cashier.
     * The order waits with status 'billing' until it is paid.
     */
    public static function billOrder(PDO $pdo, string $id): array
    {
        $check = $pdo->prepare("SELECT status, payment_status FROM orders WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $order = $check->fetch();
        if (!$order) {
            throw new RuntimeException("Order {$id} not found", 404);
        }
        if (($order['payment_status'] ?? 'paid') !== 'unpaid') {
            throw new InvalidArgumentException("Order {$id} is already paid", 400);
        }
        if (!in_array($order['status'] ?? '', ['delivered', 'completed', 'billing'], true)) {
            throw new InvalidArgumentException("Order {$id} must be delivered before payment", 400);
        }

        $stmt = $pdo->prepare("UPDATE orders SET status = 'billing' WHERE id = ?");
        $stmt->execute([$id]);

        return self::findOrder($pdo, $id) ?? ['id' => $id, 'status' => 'billing'];
    }

    public static function reopenOrder(PDO $pdo, string $id): array
    {
        $check = $pdo->prepare("SELECT id FROM orders WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        if (!$check->fetch()) {
            throw new RuntimeException("Order {$id} not found", 404);
        }

        $stmt = $pdo->prepare("UPDATE orders SET status = 'active', completed_at = NULL WHERE id = ?");
        $stmt->execute([$id]);

        return self::findOrder($pdo, $id) ?? ['id' => $id, 'status' => 'active'];
    }
}
