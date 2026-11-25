<?php

declare(strict_types=1);

class IngredientController
{
    private static function format(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'category' => (string) ($row['category'] ?? ''),
            'stock' => (int) $row['stock'],
            'initial_stock' => (int) ($row['initial_stock'] ?? 0),
            'unit' => (string) ($row['unit'] ?? ''),
            'tag' => (string) ($row['tag'] ?? ''),
            'min_stock' => (int) ($row['min_stock'] ?? 5),
            'created_at' => $row['created_at'] ?? null,
            'updated_at' => $row['updated_at'] ?? null,
        ];
    }

    public static function getAll(PDO $pdo): array
    {
        $stmt = $pdo->query("SELECT * FROM ingredients ORDER BY id ASC");
        $rows = $stmt->fetchAll();
        return array_map([self::class, 'format'], $rows);
    }

    public static function create(PDO $pdo, array $data): array
    {
        $name = trim((string) ($data['name'] ?? ''));
        if ($name === '') {
            throw new InvalidArgumentException('Ingredient name is required', 400);
        }

        $category = trim((string) ($data['category'] ?? ''));
        $stock = isset($data['stock']) ? (int) $data['stock'] : 0;
        $initialStock = isset($data['initial_stock']) ? (int) $data['initial_stock'] : ($stock > 0 ? $stock : 20);
        $unit = trim((string) ($data['unit'] ?? 'porsi'));
        $minStock = isset($data['min_stock']) ? (int) $data['min_stock'] : 5;
        $tag = trim((string) ($data['tag'] ?? strtoupper($category)));

        $stmt = $pdo->prepare("
            INSERT INTO ingredients (name, category, stock, initial_stock, unit, tag, min_stock)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([$name, $category, $stock, $initialStock, $unit, $tag, $minStock]);

        $newId = (int) $pdo->lastInsertId();
        $fetch = $pdo->prepare("SELECT * FROM ingredients WHERE id = ? LIMIT 1");
        $fetch->execute([$newId]);
        $row = $fetch->fetch();

        return $row ? self::format($row) : [
            'id' => $newId,
            'name' => $name,
            'category' => $category,
            'stock' => $stock,
            'initial_stock' => $initialStock,
            'unit' => $unit,
            'tag' => $tag,
            'min_stock' => $minStock,
        ];
    }

    public static function update(PDO $pdo, int $id, array $data): array
    {
        $check = $pdo->prepare("SELECT * FROM ingredients WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            throw new RuntimeException("Ingredient with ID {$id} not found", 404);
        }

        $name = array_key_exists('name', $data) ? trim((string) $data['name']) : (string) $existing['name'];
        if ($name === '') {
            throw new InvalidArgumentException('Ingredient name cannot be empty', 400);
        }

        $category = array_key_exists('category', $data) ? trim((string) $data['category']) : (string) $existing['category'];
        $stock = array_key_exists('stock', $data) ? max(0, (int) $data['stock']) : (int) $existing['stock'];
        $initialStock = array_key_exists('initial_stock', $data) ? (int) $data['initial_stock'] : (int) $existing['initial_stock'];
        $unit = array_key_exists('unit', $data) ? trim((string) $data['unit']) : (string) $existing['unit'];
        $tag = array_key_exists('tag', $data) ? trim((string) $data['tag']) : (string) $existing['tag'];
        $minStock = array_key_exists('min_stock', $data) ? (int) $data['min_stock'] : (int) $existing['min_stock'];

        $stmt = $pdo->prepare("
            UPDATE ingredients
            SET name = ?, category = ?, stock = ?, initial_stock = ?, unit = ?, tag = ?, min_stock = ?
            WHERE id = ?
        ");
        $stmt->execute([$name, $category, $stock, $initialStock, $unit, $tag, $minStock, $id]);

        $fetch = $pdo->prepare("SELECT * FROM ingredients WHERE id = ? LIMIT 1");
        $fetch->execute([$id]);
        $row = $fetch->fetch();

        return self::format($row ?: $existing);
    }

    public static function delete(PDO $pdo, int $id): array
    {
        $check = $pdo->prepare("SELECT id FROM ingredients WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        if (!$check->fetch()) {
            throw new RuntimeException("Ingredient with ID {$id} not found", 404);
        }

        $delRecipe = $pdo->prepare("DELETE FROM product_recipes WHERE ingredient_id = ?");
        $delRecipe->execute([$id]);

        $delIng = $pdo->prepare("DELETE FROM ingredients WHERE id = ?");
        $delIng->execute([$id]);

        return [
            'success' => true,
            'id' => $id,
        ];
    }

    public static function adjustStock(PDO $pdo, int $id, array $data): array
    {
        $check = $pdo->prepare("SELECT * FROM ingredients WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            throw new RuntimeException("Ingredient with ID {$id} not found", 404);
        }

        if (array_key_exists('exactStock', $data) && $data['exactStock'] !== null) {
            $newStock = max(0, (int) $data['exactStock']);
        } elseif (array_key_exists('delta', $data) && $data['delta'] !== null) {
            $delta = (int) $data['delta'];
            $newStock = max(0, ((int) $existing['stock']) + $delta);
        } else {
            throw new InvalidArgumentException("Either 'delta' or 'exactStock' is required", 400);
        }

        $stmt = $pdo->prepare("UPDATE ingredients SET stock = ? WHERE id = ?");
        $stmt->execute([$newStock, $id]);

        $fetch = $pdo->prepare("SELECT * FROM ingredients WHERE id = ? LIMIT 1");
        $fetch->execute([$id]);
        $row = $fetch->fetch();

        return self::format($row ?: $existing);
    }

    public static function restockAll(PDO $pdo): array
    {
        $pdo->exec("UPDATE ingredients SET stock = initial_stock");
        return self::getAll($pdo);
    }
}
