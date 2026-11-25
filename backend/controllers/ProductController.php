<?php

declare(strict_types=1);

class ProductController
{
    private static function format(array $row, array $recipe = []): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'category' => (string) ($row['category'] ?? ''),
            'price' => (int) $row['price'],
            'description' => (string) ($row['description'] ?? ''),
            'image' => (string) ($row['image'] ?? ''),
            'is_available' => (int) ($row['is_available'] ?? 1),
            'tag' => (string) ($row['tag'] ?? ''),
            'created_at' => $row['created_at'] ?? null,
            'updated_at' => $row['updated_at'] ?? null,
            'recipe' => $recipe,
        ];
    }

    private static function getProductRecipe(PDO $pdo, int $productId): array
    {
        $stmt = $pdo->prepare("
            SELECT pr.ingredient_id, pr.amount, i.name AS ingredient_name, i.unit
            FROM product_recipes pr
            LEFT JOIN ingredients i ON pr.ingredient_id = i.id
            WHERE pr.product_id = ?
            ORDER BY pr.id ASC
        ");
        $stmt->execute([$productId]);
        $rows = $stmt->fetchAll();

        return array_map(static fn(array $r) => [
            'ingredient_id' => (int) $r['ingredient_id'],
            'amount' => (int) $r['amount'],
            'name' => $r['ingredient_name'] ?? null,
            'unit' => $r['unit'] ?? null,
        ], $rows);
    }

    public static function getAll(PDO $pdo): array
    {
        $stmt = $pdo->query("SELECT * FROM products ORDER BY id ASC");
        $products = $stmt->fetchAll();

        $recipeStmt = $pdo->query("
            SELECT pr.product_id, pr.ingredient_id, pr.amount, i.name AS ingredient_name, i.unit
            FROM product_recipes pr
            LEFT JOIN ingredients i ON pr.ingredient_id = i.id
            ORDER BY pr.id ASC
        ");
        $recipeRows = $recipeStmt->fetchAll();

        $recipeMap = [];
        foreach ($recipeRows as $r) {
            $pId = (int) $r['product_id'];
            $recipeMap[$pId][] = [
                'ingredient_id' => (int) $r['ingredient_id'],
                'amount' => (int) $r['amount'],
                'name' => $r['ingredient_name'] ?? null,
                'unit' => $r['unit'] ?? null,
            ];
        }

        $result = [];
        foreach ($products as $p) {
            $id = (int) $p['id'];
            $result[] = self::format($p, $recipeMap[$id] ?? []);
        }

        return $result;
    }

    public static function create(PDO $pdo, array $data): array
    {
        $name = trim((string) ($data['name'] ?? ''));
        if ($name === '') {
            throw new InvalidArgumentException('Product name is required', 400);
        }

        $price = isset($data['price']) ? (int) $data['price'] : 0;
        $category = trim((string) ($data['category'] ?? ''));
        $description = trim((string) ($data['description'] ?? ''));
        $image = (string) ($data['image'] ?? '');
        $isAvailable = isset($data['is_available']) ? ((int) $data['is_available'] ? 1 : 0) : 1;
        $tag = trim((string) ($data['tag'] ?? ''));

        $stmt = $pdo->prepare("
            INSERT INTO products (name, category, price, description, image, is_available, tag)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([$name, $category, $price, $description, $image, $isAvailable, $tag]);
        $newId = (int) $pdo->lastInsertId();

        $recipe = $data['recipe'] ?? $data['recipes'] ?? null;
        if (is_array($recipe)) {
            self::saveRecipeItems($pdo, $newId, $recipe);
        }

        $fetch = $pdo->prepare("SELECT * FROM products WHERE id = ? LIMIT 1");
        $fetch->execute([$newId]);
        $row = $fetch->fetch();

        return self::format($row, self::getProductRecipe($pdo, $newId));
    }

    public static function update(PDO $pdo, int $id, array $data): array
    {
        $check = $pdo->prepare("SELECT * FROM products WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            throw new RuntimeException("Product with ID {$id} not found", 404);
        }

        $name = array_key_exists('name', $data) ? trim((string) $data['name']) : (string) $existing['name'];
        if ($name === '') {
            throw new InvalidArgumentException('Product name cannot be empty', 400);
        }

        $category = array_key_exists('category', $data) ? trim((string) $data['category']) : (string) $existing['category'];
        $price = array_key_exists('price', $data) ? (int) $data['price'] : (int) $existing['price'];
        $description = array_key_exists('description', $data) ? (string) $data['description'] : (string) $existing['description'];
        $image = array_key_exists('image', $data) ? (string) $data['image'] : (string) $existing['image'];
        $isAvailable = array_key_exists('is_available', $data) ? ((int) $data['is_available'] ? 1 : 0) : (int) $existing['is_available'];
        $tag = array_key_exists('tag', $data) ? trim((string) $data['tag']) : (string) $existing['tag'];

        $stmt = $pdo->prepare("
            UPDATE products
            SET name = ?, category = ?, price = ?, description = ?, image = ?, is_available = ?, tag = ?
            WHERE id = ?
        ");
        $stmt->execute([$name, $category, $price, $description, $image, $isAvailable, $tag, $id]);

        $recipe = $data['recipe'] ?? $data['recipes'] ?? null;
        if (is_array($recipe)) {
            self::saveRecipeItems($pdo, $id, $recipe);
        }

        $fetch = $pdo->prepare("SELECT * FROM products WHERE id = ? LIMIT 1");
        $fetch->execute([$id]);
        $row = $fetch->fetch();

        return self::format($row, self::getProductRecipe($pdo, $id));
    }

    public static function delete(PDO $pdo, int $id): array
    {
        $check = $pdo->prepare("SELECT id FROM products WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        if (!$check->fetch()) {
            throw new RuntimeException("Product with ID {$id} not found", 404);
        }

        $delRecipe = $pdo->prepare("DELETE FROM product_recipes WHERE product_id = ?");
        $delRecipe->execute([$id]);

        $delProd = $pdo->prepare("DELETE FROM products WHERE id = ?");
        $delProd->execute([$id]);

        return [
            'success' => true,
            'id' => $id,
        ];
    }

    public static function toggleAvailability(PDO $pdo, int $id): array
    {
        $check = $pdo->prepare("SELECT * FROM products WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            throw new RuntimeException("Product with ID {$id} not found", 404);
        }

        $newVal = ((int) $existing['is_available'] === 1) ? 0 : 1;
        $stmt = $pdo->prepare("UPDATE products SET is_available = ? WHERE id = ?");
        $stmt->execute([$newVal, $id]);

        $fetch = $pdo->prepare("SELECT * FROM products WHERE id = ? LIMIT 1");
        $fetch->execute([$id]);
        $row = $fetch->fetch();

        return self::format($row, self::getProductRecipe($pdo, $id));
    }

    public static function setRecipe(PDO $pdo, int $id, array $recipe): array
    {
        $check = $pdo->prepare("SELECT * FROM products WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            throw new RuntimeException("Product with ID {$id} not found", 404);
        }

        self::saveRecipeItems($pdo, $id, $recipe);

        return self::format($existing, self::getProductRecipe($pdo, $id));
    }

    private static function saveRecipeItems(PDO $pdo, int $productId, array $recipe): void
    {
        $del = $pdo->prepare("DELETE FROM product_recipes WHERE product_id = ?");
        $del->execute([$productId]);

        $ins = $pdo->prepare("
            INSERT INTO product_recipes (product_id, ingredient_id, amount)
            VALUES (?, ?, ?)
        ");

        foreach ($recipe as $item) {
            if (!is_array($item)) {
                continue;
            }
            $ingId = (int) ($item['ingredient_id'] ?? 0);
            $amount = max(1, (int) ($item['amount'] ?? 1));
            if ($ingId > 0) {
                $ins->execute([$productId, $ingId, $amount]);
            }
        }
    }
}
