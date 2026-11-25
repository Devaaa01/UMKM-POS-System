import {
  Ingredient,
  Product,
  Category,
  RecipeItem,
  Transaction,
  QueueOrder,
} from '../types';

export interface DatabaseBackupPayload {
  ingredients: Ingredient[];
  products: Product[];
  categories: Category[];
  productIngredientMap: Record<number, RecipeItem[]>;
  transactions: Transaction[];
  queueOrders: QueueOrder[];
  exportedAt?: string;
  version?: number;
}

export function exportDatabaseBackup(data: {
  ingredients: Ingredient[];
  products: Product[];
  categories: Category[];
  productIngredientMap: Record<number, RecipeItem[]>;
  transactions: Transaction[];
  queueOrders: QueueOrder[];
}): void {
  const payload: DatabaseBackupPayload = {
    ...data,
    exportedAt: new Date().toISOString(),
    version: 1,
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const filename = `backup-pos-semesta-${dateStr}.json`;

  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function importDatabaseBackup(file: File): Promise<DatabaseBackupPayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Format file backup tidak valid');
        }

        const essentialKeys: (keyof DatabaseBackupPayload)[] = [
          'ingredients',
          'products',
          'categories',
          'productIngredientMap',
          'transactions',
          'queueOrders',
        ];

        const missing = essentialKeys.filter((k) => !(k in parsed));
        if (missing.length > 0) {
          throw new Error(`File backup tidak lengkap: missing ${missing.join(', ')}`);
        }

        resolve(parsed as DatabaseBackupPayload);
      } catch (err: any) {
        reject(err instanceof Error ? err : new Error('Gagal membaca file backup'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsText(file);
  });
}
