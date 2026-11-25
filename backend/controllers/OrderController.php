<?php

declare(strict_types=1);

class OrderController
{
    public static function getOrders(PDO $pdo, string $status = 'active'): array
    {
        if ($status === 'completed') {
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE status = 'completed' ORDER BY completed_at DESC");
            $stmt->execute();
        } elseif ($status === 'all') {
            $stmt = $pdo->query("SELECT * FROM orders ORDER BY created_at DESC");
        } else {
            $stmt = $pdo->prepare("SELECT * FROM orders WHERE status = ? ORDER BY created_at ASC");
            $stmt->execute([$status]);
        }
        $orders = $stmt->fetchAll();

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
            'payment_method' => (string) ($o['payment_method'] ?? 'cash'),
            'status' => (string) ($o['status'] ?? 'active'),
            'customer_note' => (string) ($o['customer_note'] ?? ''),
            'created_at' => $o['created_at'] ?? null,
            'completed_at' => $o['completed_at'] ?? null,
            'items' => $itemMap[(string) $o['id']] ?? [],
        ], $orders);
    }

    public static function createOrder(PDO $pdo, array $data): array
    {
        $items = $data['items'] ?? [];
        if (!is_array($items) || empty($items)) {
            throw new InvalidArgumentException('Order must contain at least one item', 400);
        }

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

                $pName = (string) ($item['product_name'] ?? $prod['name']);
                $pPrice = isset($item['product_price']) ? (int) $item['product_price'] : (int) $prod['price'];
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

            $orderTotal = isset($data['total']) ? (int) $data['total'] : $totalAmount;
            $paymentMethod = (string) ($data['payment_method'] ?? 'cash');
            $cashReceived = isset($data['cash_received']) ? (int) $data['cash_received'] : null;
            $changeAmount = 0;

            if (strtolower($paymentMethod) === 'cash') {
                if ($cashReceived === null || $cashReceived < $orderTotal) {
                    throw new InvalidArgumentException("Cash received ({$cashReceived}) is less than total ({$orderTotal})", 400);
                }
                $changeAmount = $cashReceived - $orderTotal;
            } else {
                $cashReceived = $cashReceived ?? $orderTotal;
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

            // 3. Sequential daily order number
            $numStmt = $pdo->query("SELECT COUNT(*) AS cnt FROM transactions WHERE DATE(created_at) = CURDATE()");
            $orderNumber = ((int) $numStmt->fetch()['cnt']) + 1;

            $orderId = 'Q-' . uniqid();
            $orderType = (string) ($data['order_type'] ?? 'dine_in');
            $customerNote = trim((string) ($data['customer_note'] ?? ''));

            // 4. Insert into orders
            $insOrder = $pdo->prepare("
                INSERT INTO orders (id, order_number, order_type, total, payment_method, status, customer_note)
                VALUES (?, ?, ?, ?, ?, 'active', ?)
            ");
            $insOrder->execute([$orderId, $orderNumber, $orderType, $orderTotal, $paymentMethod, $customerNote]);

            // 5. Insert order_items
            $insItem = $pdo->prepare("
                INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity, note)
                VALUES (?, ?, ?, ?, ?, ?)
            ");
            foreach ($resolvedItems as $ri) {
                $insItem->execute([$orderId, $ri['product_id'], $ri['product_name'], $ri['product_price'], $ri['quantity'], $ri['note']]);
            }

            // 6. Insert transaction
            $txId = 'TX-' . time() . '-' . $orderNumber;
            $insTx = $pdo->prepare("
                INSERT INTO transactions (id, order_number, order_type, total, payment_method, cash_received, change_amount, customer_note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $insTx->execute([$txId, $orderNumber, $orderType, $orderTotal, $paymentMethod, $cashReceived, $changeAmount, $customerNote]);

            // 7. Deduct ingredients
            $deductStmt = $pdo->prepare("UPDATE ingredients SET stock = stock - ? WHERE id = ?");
            foreach ($requiredIngredients as $ingId => $needed) {
                $deductStmt->execute([$needed, $ingId]);
            }

            $pdo->commit();

            return [
                'order' => [
                    'id' => $orderId,
                    'order_number' => $orderNumber,
                    'order_type' => $orderType,
                    'total' => $orderTotal,
                    'payment_method' => $paymentMethod,
                    'status' => 'active',
                    'customer_note' => $customerNote,
                    'items' => $resolvedItems,
                ],
                'transaction' => [
                    'id' => $txId,
                    'order_number' => $orderNumber,
                    'order_type' => $orderType,
                    'total' => $orderTotal,
                    'payment_method' => $paymentMethod,
                    'cash_received' => $cashReceived,
                    'change_amount' => $changeAmount,
                    'customer_note' => $customerNote,
                ],
            ];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public static function completeOrder(PDO $pdo, string $id): array
    {
        $check = $pdo->prepare("SELECT id FROM orders WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        if (!$check->fetch()) {
            throw new RuntimeException("Order {$id} not found", 404);
        }

        $stmt = $pdo->prepare("UPDATE orders SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?");
        $stmt->execute([$id]);

        $orders = self::getOrders($pdo, 'all');
        foreach ($orders as $o) {
            if ($o['id'] === $id) {
                return $o;
            }
        }
        return ['id' => $id, 'status' => 'completed'];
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

        $orders = self::getOrders($pdo, 'all');
        foreach ($orders as $o) {
            if ($o['id'] === $id) {
                return $o;
            }
        }
        return ['id' => $id, 'status' => 'active'];
    }
}
