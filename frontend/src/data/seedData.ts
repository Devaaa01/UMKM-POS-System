import { Category, Ingredient, Product, RecipeItem, QueueOrder, Transaction } from '../types';

export const initialCategories: Category[] = [
  { id: 'semua', name: 'Semua' },
  { id: 'ayam', name: 'Ayam' },
  { id: 'nila', name: 'Nila' },
  { id: 'lele', name: 'Lele' },
  { id: 'tambahan', name: 'Tambahan' },
  { id: 'minuman', name: 'Minuman' },
];

export const initialIngredients: Ingredient[] = [
  { id: 1, name: 'Ayam Potong', category: 'ayam', stock: 20, initialStock: 20, unit: 'porsi', tag: 'AYAM', minStock: 5 },
  { id: 2, name: 'Ikan Nila', category: 'nila', stock: 20, initialStock: 20, unit: 'ekor', tag: 'NILA', minStock: 5 },
  { id: 3, name: 'Ikan Lele', category: 'lele', stock: 10, initialStock: 10, unit: 'ekor', tag: 'LELE', minStock: 3 },
  { id: 4, name: 'Sate Kulit', category: 'tambahan', stock: 30, initialStock: 30, unit: 'tusuk', tag: 'SATE', minStock: 10 },
  { id: 5, name: 'Sate Ati Ampela', category: 'tambahan', stock: 25, initialStock: 25, unit: 'tusuk', tag: 'SATE', minStock: 10 },
  { id: 6, name: 'Sate Usus', category: 'tambahan', stock: 25, initialStock: 25, unit: 'tusuk', tag: 'SATE', minStock: 10 },
  { id: 7, name: 'Kepala Ayam', category: 'tambahan', stock: 15, initialStock: 15, unit: 'biji', tag: 'EKSTRA', minStock: 5 },
  { id: 8, name: 'Tahu', category: 'tambahan', stock: 30, initialStock: 30, unit: 'potong', tag: 'EKSTRA', minStock: 10 },
  { id: 9, name: 'Tempe', category: 'tambahan', stock: 30, initialStock: 30, unit: 'potong', tag: 'EKSTRA', minStock: 10 },
  { id: 10, name: 'Teh Manis Hangat', category: 'minuman', stock: 50, initialStock: 50, unit: 'porsi', tag: 'TEH', minStock: 10 },
  { id: 11, name: 'Es Teh Manis', category: 'minuman', stock: 50, initialStock: 50, unit: 'porsi', tag: 'ES TEH', minStock: 10 },
  { id: 12, name: 'Vit Botol 550ml', category: 'minuman', stock: 48, initialStock: 48, unit: 'botol', tag: 'AIR', minStock: 12 },
  { id: 13, name: 'Le Mineral 600ml', category: 'minuman', stock: 48, initialStock: 48, unit: 'botol', tag: 'AIR', minStock: 12 },
  { id: 14, name: 'Teh Pucuk', category: 'minuman', stock: 48, initialStock: 48, unit: 'botol', tag: 'TEH', minStock: 12 },
];

export const initialProducts: Product[] = [
  { id: 1, name: 'Ayam Paket Special', category: 'ayam', price: 30000, description: 'Nasi + Ayam + Tahu + Tempe + Ati Ampela + Kepala/Usus + Air Minum Vit 550ml', isAvailable: true, tag: 'SPECIAL', image: '' },
  { id: 2, name: 'Ayam Paket Lengkap', category: 'ayam', price: 20000, description: 'Nasi + Ayam + Tahu + Tempe', isAvailable: true, tag: 'LENGKAP', image: '' },
  { id: 3, name: 'Ayam + Nasi', category: 'ayam', price: 18000, description: 'Ayam Goreng Cabe Ijo + Nasi Putih', isAvailable: true, tag: 'AYAM', image: '' },
  { id: 4, name: 'Ayam', category: 'ayam', price: 15000, description: 'Ayam Goreng Cabe Ijo (Ala Carte)', isAvailable: true, tag: 'AYAM', image: '' },
  { id: 5, name: 'Nila Paket Special', category: 'nila', price: 35000, description: 'Nasi + Nila + Tahu + Tempe + Ati Ampela + Kepala/Usus + Air Minum Vit 550ml', isAvailable: true, tag: 'SPECIAL', image: '' },
  { id: 6, name: 'Nila Paket Lengkap', category: 'nila', price: 23000, description: 'Nasi + Nila + Tahu + Tempe', isAvailable: true, tag: 'LENGKAP', image: '' },
  { id: 7, name: 'Nila + Nasi', category: 'nila', price: 21000, description: 'Ikan Nila Goreng Cabe Ijo + Nasi Putih', isAvailable: true, tag: 'NILA', image: '' },
  { id: 8, name: 'Nila', category: 'nila', price: 17000, description: 'Ikan Nila Goreng Cabe Ijo (Ala Carte)', isAvailable: true, tag: 'NILA', image: '' },
  { id: 9, name: 'Lele Paket Special', category: 'lele', price: 27000, description: 'Nasi + Lele + Tahu + Tempe + Ati Ampela + Kepala/Usus + Air Minum Vit 550ml', isAvailable: true, tag: 'SPECIAL', image: '' },
  { id: 10, name: 'Lele Paket Lengkap', category: 'lele', price: 17000, description: 'Nasi + Lele + Tahu + Tempe', isAvailable: true, tag: 'LENGKAP', image: '' },
  { id: 11, name: 'Lele + Nasi', category: 'lele', price: 15000, description: 'Lele Goreng Crispy Cabe Ijo + Nasi Putih', isAvailable: true, tag: 'LELE', image: '' },
  { id: 12, name: 'Lele', category: 'lele', price: 11000, description: 'Lele Goreng Crispy Cabe Ijo (Ala Carte)', isAvailable: true, tag: 'LELE', image: '' },
  { id: 13, name: 'Sate Kulit', category: 'tambahan', price: 4000, description: 'Sate kulit ayam goreng renyah gurih', isAvailable: true, tag: 'SATE', image: '' },
  { id: 14, name: 'Sate Ati Ampela', category: 'tambahan', price: 3000, description: 'Sate ati ampela ungkep bumbu kuning', isAvailable: true, tag: 'SATE', image: '' },
  { id: 15, name: 'Sate Usus', category: 'tambahan', price: 3000, description: 'Sate usus ayam goreng gurih', isAvailable: true, tag: 'SATE', image: '' },
  { id: 16, name: 'Kepala Ayam', category: 'tambahan', price: 3000, description: 'Kepala ayam goreng rempah empuk', isAvailable: true, tag: 'EKSTRA', image: '' },
  { id: 17, name: 'Tahu', category: 'tambahan', price: 1000, description: 'Tahu goreng renyah gurih', isAvailable: true, tag: 'EKSTRA', image: '' },
  { id: 18, name: 'Tempe', category: 'tambahan', price: 1000, description: 'Tempe goreng renyah gurih', isAvailable: true, tag: 'EKSTRA', image: '' },
  { id: 19, name: 'Nasi Putih', category: 'tambahan', price: 4000, description: 'Nasi putih pulen hangat', isAvailable: true, tag: 'NASI', image: '' },
  { id: 20, name: 'Teh Manis Hangat', category: 'minuman', price: 4000, description: 'Teh melati hangat wangi manis', isAvailable: true, tag: 'TEH', image: '' },
  { id: 21, name: 'Es Teh Manis', category: 'minuman', price: 5000, description: 'Es teh manis dingin segar', isAvailable: true, tag: 'ES TEH', image: '' },
  { id: 22, name: 'Vit Botol 550ml', category: 'minuman', price: 4000, description: 'Air mineral Vit botol 550ml', isAvailable: true, tag: 'AIR', image: '' },
  { id: 23, name: 'Le Mineral 600ml', category: 'minuman', price: 5000, description: 'Air mineral Le Mineral botol 600ml', isAvailable: true, tag: 'AIR', image: '' },
  { id: 24, name: 'Teh Pucuk', category: 'minuman', price: 5000, description: 'Teh Pucuk Harum botol dingin', isAvailable: true, tag: 'TEH', image: '' },
];

export const productIngredientMap: Record<number, RecipeItem[]> = {
  1: [
    { ingredientId: 1, amount: 1 },
    { ingredientId: 8, amount: 1 },
    { ingredientId: 9, amount: 1 },
    { ingredientId: 5, amount: 1 },
    { ingredientId: 12, amount: 1 },
  ],
  2: [
    { ingredientId: 1, amount: 1 },
    { ingredientId: 8, amount: 1 },
    { ingredientId: 9, amount: 1 },
  ],
  3: [{ ingredientId: 1, amount: 1 }],
  4: [{ ingredientId: 1, amount: 1 }],
  5: [
    { ingredientId: 2, amount: 1 },
    { ingredientId: 8, amount: 1 },
    { ingredientId: 9, amount: 1 },
    { ingredientId: 5, amount: 1 },
    { ingredientId: 12, amount: 1 },
  ],
  6: [
    { ingredientId: 2, amount: 1 },
    { ingredientId: 8, amount: 1 },
    { ingredientId: 9, amount: 1 },
  ],
  7: [{ ingredientId: 2, amount: 1 }],
  8: [{ ingredientId: 2, amount: 1 }],
  9: [
    { ingredientId: 3, amount: 1 },
    { ingredientId: 8, amount: 1 },
    { ingredientId: 9, amount: 1 },
    { ingredientId: 5, amount: 1 },
    { ingredientId: 12, amount: 1 },
  ],
  10: [
    { ingredientId: 3, amount: 1 },
    { ingredientId: 8, amount: 1 },
    { ingredientId: 9, amount: 1 },
  ],
  11: [{ ingredientId: 3, amount: 1 }],
  12: [{ ingredientId: 3, amount: 1 }],
  13: [{ ingredientId: 4, amount: 1 }],
  14: [{ ingredientId: 5, amount: 1 }],
  15: [{ ingredientId: 6, amount: 1 }],
  16: [{ ingredientId: 7, amount: 1 }],
  17: [{ ingredientId: 8, amount: 1 }],
  18: [{ ingredientId: 9, amount: 1 }],
  19: [],
  20: [{ ingredientId: 10, amount: 1 }],
  21: [{ ingredientId: 11, amount: 1 }],
  22: [{ ingredientId: 12, amount: 1 }],
  23: [{ ingredientId: 13, amount: 1 }],
  24: [{ ingredientId: 14, amount: 1 }],
};

export const initialQueueOrders: QueueOrder[] = [
  {
    id: 'Q-001',
    orderNumber: 1,
    orderType: 'dine_in',
    customerNote: 'Sambal pisah, paha atas',
    items: [
      { product: initialProducts[0], quantity: 1, note: 'Sambal pisah' },
      { product: initialProducts[20], quantity: 1, note: 'Manis sedang' },
    ],
    total: 35000,
    paymentMethod: 'cash',
    status: 'active',
    createdAt: '13:42',
  },
  {
    id: 'Q-002',
    orderNumber: 2,
    orderType: 'takeaway',
    customerNote: 'Bungkus terpisah plastik',
    items: [
      { product: initialProducts[1], quantity: 1, note: 'Goreng garing' },
      { product: initialProducts[20], quantity: 1, note: 'Dingin' },
    ],
    total: 25000,
    paymentMethod: 'qris',
    status: 'active',
    createdAt: '13:45',
  },
];

const generateRealisticSeedTransactions = (): Transaction[] => {
  const transactions: Transaction[] = [];
  const now = new Date();

  const basketTemplates = [
    [{ pId: 2, q: 1, note: 'Sambal sedang' }],
    [{ pId: 2, q: 2 }],
    [{ pId: 2, q: 1, note: 'Paha atas' }],
    [{ pId: 2, q: 1 }, { pId: 13, q: 1 }],
    [{ pId: 2, q: 2 }],
    [{ pId: 2, q: 1 }, { pId: 17, q: 1 }, { pId: 18, q: 1 }],
    [{ pId: 2, q: 1 }],
    [{ pId: 2, q: 2 }],
    [{ pId: 2, q: 1, note: 'Dada' }],
    [{ pId: 2, q: 1 }, { pId: 21, q: 1, note: 'Manis sedang' }],
    [{ pId: 2, q: 1 }],
    [{ pId: 2, q: 2 }],
    [{ pId: 2, q: 1, note: 'Goreng garing' }],
    [{ pId: 2, q: 1 }],

    [{ pId: 6, q: 1 }],
    [{ pId: 6, q: 1 }],
    [{ pId: 6, q: 1 }, { pId: 14, q: 1 }],
    [{ pId: 6, q: 1 }],
    [{ pId: 6, q: 1 }],
    [{ pId: 6, q: 1 }, { pId: 21, q: 1 }],
    [{ pId: 6, q: 1 }],
    [{ pId: 6, q: 1 }],

    [{ pId: 10, q: 1, note: 'Goreng garing' }],
    [{ pId: 10, q: 1 }],
    [{ pId: 10, q: 1 }],
    [{ pId: 10, q: 1 }],
    [{ pId: 10, q: 1 }],
    [{ pId: 10, q: 1 }],

    [{ pId: 4, q: 1 }],
    [{ pId: 4, q: 2 }],
    [{ pId: 4, q: 1 }, { pId: 19, q: 1 }],
    [{ pId: 4, q: 1 }],

    [{ pId: 3, q: 1 }],
    [{ pId: 1, q: 1, note: 'Sambal pisah' }],
    [{ pId: 5, q: 1 }],
    [{ pId: 9, q: 1 }],
    [{ pId: 2, q: 1 }, { pId: 20, q: 1 }],
    [{ pId: 21, q: 1 }],
  ];

  const timesToday = [
    [10, 15], [10, 28], [10, 42], [10, 55], [11, 8], [11, 20], [11, 32], [11, 45],
    [11, 58], [12, 10], [12, 20], [12, 30], [12, 40], [12, 50], [13, 0], [13, 12],
    [13, 25], [13, 38], [13, 50], [14, 5], [14, 20], [16, 45], [17, 10], [17, 25],
    [17, 40], [17, 55], [18, 10], [18, 25], [18, 40], [18, 55], [19, 10], [19, 25],
    [19, 45], [20, 5], [20, 25]
  ];

  for (let i = 0; i < timesToday.length; i++) {
    const [h, m] = timesToday[i];
    const orderNum = i + 1;
    const tDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
    const tpl = basketTemplates[i % basketTemplates.length];

    let total = 0;
    const items = tpl.map((t) => {
      const prod = initialProducts.find((p) => p.id === t.pId) || initialProducts[0];
      total += prod.price * t.q;
      return {
        product: prod,
        quantity: t.q,
        note: t.note,
      };
    });

    const isDineIn = i % 3 !== 2;
    const isCash = i % 2 === 0;
    const cashRec = isCash ? Math.ceil(total / 10000) * 10000 : total;

    transactions.push({
      id: `TX-${tDate.getTime()}-${orderNum}`,
      orderNumber: orderNum,
      orderType: isDineIn ? 'dine_in' : 'takeaway',
      items,
      total,
      paymentMethod: isCash ? 'cash' : 'qris',
      cashReceived: isCash ? cashRec : undefined,
      change: isCash ? cashRec - total : undefined,
      timestamp: tDate.toISOString(),
      customerNote: i === 0 ? 'Sambal pisah, paha atas' : i === 2 ? 'Bungkus terpisah plastik' : undefined,
    });
  }

  for (let d = 1; d <= 29; d++) {
    const pastDate = new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
    const dayOrders = 22 + (d % 6);
    for (let o = 0; o < dayOrders; o++) {
      const h = 10 + Math.floor((o / dayOrders) * 11);
      const m = (o * 17) % 60;
      const tDate = new Date(pastDate.getFullYear(), pastDate.getMonth(), pastDate.getDate(), h, m, 0);
      const tpl = basketTemplates[(o + d) % basketTemplates.length];

      let total = 0;
      const items = tpl.map((t) => {
        const prod = initialProducts.find((p) => p.id === t.pId) || initialProducts[0];
        total += prod.price * t.q;
        return {
          product: prod,
          quantity: t.q,
        };
      });

      const isDineIn = (o + d) % 3 !== 2;
      const isCash = (o + d) % 2 === 0;

      transactions.push({
        id: `TX-${tDate.getTime()}-${o + 1}`,
        orderNumber: o + 1,
        orderType: isDineIn ? 'dine_in' : 'takeaway',
        items,
        total,
        paymentMethod: isCash ? 'cash' : 'qris',
        timestamp: tDate.toISOString(),
      });
    }
  }

  return transactions;
};

export const initialTransactions: Transaction[] = generateRealisticSeedTransactions();
