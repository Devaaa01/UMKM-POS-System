<?php

declare(strict_types=1);

class CategoryController
{
    public static function getAll(PDO $pdo): array
    {
        $stmt = $pdo->query("SELECT id, name, created_at FROM categories ORDER BY id ASC");
        return $stmt->fetchAll();
    }

    public static function create(PDO $pdo, array $data): array
    {
        $id = strtolower(trim((string) ($data['id'] ?? '')));
        $name = trim((string) ($data['name'] ?? ''));

        if ($id === '' || $name === '') {
            throw new InvalidArgumentException('ID and Name are required', 400);
        }

        // Check if category ID exists
        $check = $pdo->prepare("SELECT id FROM categories WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        if ($check->fetch()) {
            throw new RuntimeException("Category with ID '{$id}' already exists", 409);
        }

        $stmt = $pdo->prepare("INSERT INTO categories (id, name) VALUES (?, ?)");
        $stmt->execute([$id, $name]);

        $fetch = $pdo->prepare("SELECT id, name, created_at FROM categories WHERE id = ? LIMIT 1");
        $fetch->execute([$id]);
        $record = $fetch->fetch();

        return $record ?: ['id' => $id, 'name' => $name];
    }

    public static function delete(PDO $pdo, string $id): array
    {
        $id = strtolower(trim($id));
        $protected = ['semua', 'ayam', 'nila', 'lele', 'tambahan', 'minuman'];
        if (in_array($id, $protected, true)) {
            throw new InvalidArgumentException('Kategori dasar sistem tidak dapat dihapus', 400);
        }

        $check = $pdo->prepare("SELECT id, name FROM categories WHERE id = ? LIMIT 1");
        $check->execute([$id]);
        $cat = $check->fetch();
        if (!$cat) {
            throw new RuntimeException("Kategori '{$id}' tidak ditemukan", 404);
        }

        // Reassign any products under this category to 'tambahan'
        $updateProducts = $pdo->prepare("UPDATE products SET category = 'tambahan' WHERE category = ?");
        $updateProducts->execute([$id]);

        $stmt = $pdo->prepare("DELETE FROM categories WHERE id = ?");
        $stmt->execute([$id]);

        return [
            'status' => 'deleted',
            'id' => $id,
            'name' => $cat['name'],
        ];
    }
}
