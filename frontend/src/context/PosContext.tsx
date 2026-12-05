import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ActiveTab,
  CartItem,
  Category,
  Ingredient,
  ManageSubTab,
  OrderType,
  PaymentMethod,
  Product,
  QueueOrder,
  RecipeItem,
  Transaction,
} from '../types';
import {
  initialCategories,
  initialIngredients,
  initialProducts,
  initialQueueOrders,
  productIngredientMap as initialProductIngredientMap,
} from '../data/seedData';
import { api } from '../services/api';
import {
  discardRejected,
  flushOutbox,
  getOutbox,
  isPending,
  newClientId,
  onOutboxChange,
  OutboxOp,
  sendOrQueue,
  sendStamp,
} from '../services/outbox';
import { paymentCode } from '../utils/channels';
import { formatOrderNumber } from '../utils/orderNumber';
import { useAuth } from './AuthContext';

// How often the queue board is reloaded, so orders from other devices appear (ms)
const POLL_INTERVAL_MS = 5000;

// Server data wins, except for orders with actions still waiting to be sent
const mergeBoard = (server: QueueOrder[], local: QueueOrder[]): QueueOrder[] => [
  ...server.filter((o) => !isPending(o.id)),
  // 'LOCAL-' orders were saved by an older version and were never sent
  ...local.filter((q) => isPending(q.id) || q.id.startsWith('LOCAL-')),
];

const errorMessage = (err: unknown): string => {
  const msg = err instanceof Error ? err.message : String(err);
  // Translate the backend's most common rejections for the cashier
  const stock = msg.match(/^Insufficient stock for '(.+)': need (\d+), available (\d+)/);
  if (stock) return `stok ${stock[1]} tinggal ${stock[3]} (butuh ${stock[2]})`;
  if (/is already paid/.test(msg)) return 'pesanan sudah dibayar';
  if (/(has been|is already) cancelled/.test(msg)) return 'pesanan sudah dibatalkan';
  if (/^Order .+ not found/.test(msg)) return 'pesanan tidak ditemukan di server';
  return msg;
};

interface ToastState {
  message: string;
  visible: boolean;
}

export interface PosContextType {
  isOnline: boolean;
  /** Order actions not yet on the server, and why the server refused one (if it did). */
  unsentCount: number;
  syncError: string | null;
  discardUnsent: () => void;
  ingredients: Ingredient[];
  setIngredients: React.Dispatch<React.SetStateAction<Ingredient[]>>;
  adjustStock: (id: number, delta: number) => void;
  setExactStock: (id: number, val: number) => void;
  addIngredient: (item: Omit<Ingredient, 'id'> | Ingredient) => void;
  updateIngredient: (item: Ingredient) => void;
  deleteIngredient: (id: number) => void;
  quickRestockAll: () => void;

  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  addProduct: (product: Omit<Product, 'id'> | Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: number) => void;
  toggleProductAvailability: (id: number) => void;

  categories: Category[];
  addCategory: (cat: Category) => void;
  deleteCategory: (id: string) => void;

  productIngredientMap: Record<number, RecipeItem[]>;
  setProductRecipe: (productId: number, recipe: RecipeItem[]) => void;
  getProductStock: (productId: number) => number | null;
  getAvailableStockForProduct: (productId: number, currentCart?: CartItem[]) => number | null;

  cart: CartItem[];
  orderType: OrderType;
  setOrderType: (type: OrderType) => void;
  customerNote: string;
  setCustomerNote: (note: string) => void;
  addToCart: (product: Product) => void;
  updateCartQty: (productId: number, delta: number) => void;
  updateCartItemNote: (productId: number, note: string) => void;
  removeFromCart: (productId: number) => void;
  clearCart: () => void;
  cartSubtotal: number;
  cartTotalItems: number;

  queueOrders: QueueOrder[];
  setQueueOrders: React.Dispatch<React.SetStateAction<QueueOrder[]>>;
  addQueueOrder: (order: QueueOrder) => void;
  completeQueueOrder: (orderId: string) => void;
  reopenQueueOrder: (id: string) => void;
  /** Marks a served order as delivered to the customer. */
  deliverQueueOrder: (orderId: string) => void;
  /** "Lanjut Pembayaran": sends a delivered, unpaid order to the Pembayaran tab. */
  sendQueueOrderToPayment: (orderId: string) => void;
  /** Sends the current cart to the kitchen queue as an unpaid order. */
  placeOrder: () => Promise<QueueOrder | null>;
  /** Pays an unpaid queue order and records its transaction. */
  payQueueOrder: (
    orderId: string,
    payment: { paymentMethod: PaymentMethod; cashReceived: number }
  ) => Promise<Transaction | null>;
  /** Cancels an unpaid queue order and returns its ingredients to stock. */
  cancelQueueOrder: (orderId: string) => Promise<boolean>;

  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  addTransaction: (tx: Transaction) => void;
  voidTransaction: (txId: string, reason?: string) => void;

  restoreDatabaseState: (data: {
    ingredients?: Ingredient[];
    products?: Product[];
    categories?: Category[];
    productIngredientMap?: Record<number, RecipeItem[]>;
    transactions?: Transaction[];
    queueOrders?: QueueOrder[];
  }) => void;

  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  manageSubTab: ManageSubTab;
  setManageSubTab: (subTab: ManageSubTab) => void;

  toast: ToastState;
  showToast: (message: string) => void;

  isAddIngredientModalOpen: boolean;
  setIsAddIngredientModalOpen: (v: boolean) => void;
  isAddMenuModalOpen: boolean;
  setIsAddMenuModalOpen: (v: boolean) => void;
  editingIngredient: Ingredient | null;
  setEditingIngredient: (item: Ingredient | null) => void;
  editingProduct: Product | null;
  setEditingProduct: (item: Product | null) => void;
  activeQueueCount: number;
}

const PosContext = createContext<PosContextType | undefined>(undefined);

function getStoredValue<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (err) {
    console.error(`Error reading localStorage key "${key}":`, err);
    return defaultValue;
  }
}

function setStoredValue<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Error saving localStorage key "${key}":`, err);
  }
}

const OFFICIAL_BANNER_MENU_VERSION = '2026-11-02-sync-umkm-tx-v14-hero-paket-lengkap';

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ingredients, setIngredients] = useState<Ingredient[]>(() => {
    const version = getStoredValue<string>('pos_menu_banner_version', '');
    if (version !== OFFICIAL_BANNER_MENU_VERSION) {
      setStoredValue('pos_ingredients', initialIngredients);
      return initialIngredients;
    }
    return getStoredValue<Ingredient[]>('pos_ingredients', initialIngredients);
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const version = getStoredValue<string>('pos_menu_banner_version', '');
    if (version !== OFFICIAL_BANNER_MENU_VERSION) {
      setStoredValue('pos_menu_banner_version', OFFICIAL_BANNER_MENU_VERSION);
      setStoredValue('pos_products', initialProducts);
      setStoredValue('pos_product_ingredient_map', initialProductIngredientMap);
      setStoredValue('pos_queue_orders', initialQueueOrders);
      setStoredValue('pos_transactions', []);
      return initialProducts;
    }
    return getStoredValue<Product[]>('pos_products', initialProducts);
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const stored = getStoredValue<Category[]>('pos_categories', initialCategories);
    const cleaned = stored.filter(
      (c) => !c.id.startsWith('camilan') && c.name.toLowerCase() !== 'camilan gurih'
    );
    if (cleaned.length !== stored.length) {
      setStoredValue('pos_categories', cleaned.length >= 6 ? cleaned : initialCategories);
    }
    return cleaned.length >= 6 ? cleaned : initialCategories;
  });

  const [productIngredientMap, setProductIngredientMap] = useState<Record<number, RecipeItem[]>>(() => {
    const version = getStoredValue<string>('pos_menu_banner_version', '');
    if (version !== OFFICIAL_BANNER_MENU_VERSION) {
      return initialProductIngredientMap;
    }
    const stored = getStoredValue<Record<number, RecipeItem[]>>('pos_product_ingredient_map', initialProductIngredientMap);
    return { ...initialProductIngredientMap, ...(stored || {}) };
  });

  const [queueOrders, setQueueOrders] = useState<QueueOrder[]>(() => {
    const version = getStoredValue<string>('pos_menu_banner_version', '');
    if (version !== OFFICIAL_BANNER_MENU_VERSION) {
      return initialQueueOrders;
    }
    return getStoredValue<QueueOrder[]>('pos_queue_orders', initialQueueOrders);
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const version = getStoredValue<string>('pos_menu_banner_version', '');
    if (version !== OFFICIAL_BANNER_MENU_VERSION) {
      return [];
    }
    return getStoredValue<Transaction[]>('pos_transactions', []);
  });

  useEffect(() => {
    setStoredValue('pos_ingredients', ingredients);
  }, [ingredients]);

  useEffect(() => {
    setStoredValue('pos_products', products);
  }, [products]);

  useEffect(() => {
    setStoredValue('pos_categories', categories);
  }, [categories]);

  useEffect(() => {
    setStoredValue('pos_product_ingredient_map', productIngredientMap);
  }, [productIngredientMap]);

  useEffect(() => {
    setStoredValue('pos_queue_orders', queueOrders);
  }, [queueOrders]);

  useEffect(() => {
    setStoredValue('pos_transactions', transactions);
  }, [transactions]);

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const { token } = useAuth();

  const [outbox, setOutbox] = useState(getOutbox);
  useEffect(() => onOutboxChange(setOutbox), []);
  const refused = outbox.find((e) => e.error)?.error;
  const resyncRef = useRef<(() => void) | null>(null);
  const discardUnsent = useCallback(() => {
    discardRejected();
    // Reload so the screen shows what the server really has
    resyncRef.current?.();
  }, []);

  useEffect(() => {
    // The API needs a login, so load server data only once there is one (and again after re-login)
    if (!token) return;
    let isMounted = true;
    let needsFullSync = true;
    let isPolling = false;
    const syncWithServer = async () => {
      try {
        await flushOutbox();
        const stamp = sendStamp();
        const [apiIngs, apiProds, apiCats, apiOrders, apiTxs] = await Promise.all([
          api.getIngredients(),
          api.getProducts(),
          api.getCategories(),
          api.getOrders('board'),
          api.getTransactions('all'),
        ]);

        if (!isMounted) return;
        setIsOnline(true);
        // An action was sent while loading: this answer may be older, so load again later
        if (stamp === null || stamp !== sendStamp()) return;
        needsFullSync = false;

        if (Array.isArray(apiIngs) && apiIngs.length > 0) {
          setIngredients(apiIngs);
        }
        if (Array.isArray(apiProds) && apiProds.length > 0) {
          setProducts(apiProds);
          setProductIngredientMap((prev) => {
            const nextMap = { ...prev };
            for (const p of apiProds) {
              const r = (p as unknown as { recipe?: RecipeItem[] }).recipe;
              if (Array.isArray(r) && r.length > 0) {
                nextMap[p.id] = r;
              }
            }
            return nextMap;
          });
        }
        if (Array.isArray(apiCats) && apiCats.length > 0) {
          const cleanedCats = apiCats.filter(
            (c) => !c.id.startsWith('camilan') && c.name.toLowerCase() !== 'camilan gurih'
          );
          setCategories(cleanedCats.length >= 6 ? cleanedCats : initialCategories);
        }
        if (Array.isArray(apiOrders)) {
          // Server is the source of truth for the queue board: orders still cooking,
          // open bills, and today's served/delivered orders. Unsent ones stay local.
          setQueueOrders((prev) => mergeBoard(apiOrders, prev));
        }
        // An empty list is a real answer too: show it instead of older cached sales
        if (Array.isArray(apiTxs)) {
          setTransactions((prev) => [
            ...prev.filter((t) => isPending(t.id)),
            ...apiTxs.filter((t) => !isPending(t.id)),
          ]);
        }
      } catch (err) {
        if (!isMounted) return;
        setIsOnline(false);
        needsFullSync = true;
        console.warn('Backend API unreachable, using cached localStorage state:', err);
      }
    };

    const poll = async () => {
      if (isPolling) return;
      isPolling = true;
      try {
        if ((await flushOutbox()) > 0) needsFullSync = true;
        if (needsFullSync) {
          await syncWithServer();
          return;
        }
        const stamp = sendStamp();
        const apiOrders = await api.getOrders('board');
        if (!isMounted) return;
        setIsOnline(true);
        if (stamp !== null && stamp === sendStamp()) {
          setQueueOrders((prev) => mergeBoard(apiOrders, prev));
        }
      } catch {
        if (!isMounted) return;
        setIsOnline(false);
        needsFullSync = true;
      } finally {
        isPolling = false;
      }
    };

    resyncRef.current = () => {
      needsFullSync = true;
      void poll();
    };
    void poll();
    const timer = setInterval(poll, POLL_INTERVAL_MS);
    window.addEventListener('online', poll);
    return () => {
      isMounted = false;
      resyncRef.current = null;
      clearInterval(timer);
      window.removeEventListener('online', poll);
    };
  }, [token]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [customerNote, setCustomerNote] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [manageSubTab, setManageSubTab] = useState<ManageSubTab>('stock');
  // Sales made on other devices arrive when the dashboard or report is opened
  useEffect(() => {
    if (activeTab === 'dashboard' || activeTab === 'reports') resyncRef.current?.();
  }, [activeTab]);
  const [toast, setToast] = useState<ToastState>({ message: '', visible: false });

  const [isAddIngredientModalOpen, setIsAddIngredientModalOpen] = useState<boolean>(false);
  const [isAddMenuModalOpen, setIsAddMenuModalOpen] = useState<boolean>(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const activeQueueCount = useMemo(() => {
    return queueOrders.filter((o) => o.status === 'active').length;
  }, [queueOrders]);

  const showToast = useCallback((message: string) => {
    setToast({ message, visible: true });
    const timer = setTimeout(() => {
      setToast({ message: '', visible: false });
    }, 3500);
    return () => clearTimeout(timer);
  }, []);

  const getProductStock = useCallback(
    (productId: number): number | null => {
      const prod = products.find((p) => String(p.id) === String(productId));
      if (!prod) return null;

      let recipe = productIngredientMap[productId] || productIngredientMap[Number(productId)];
      if ((!recipe || recipe.length === 0) && initialProductIngredientMap[productId]?.length) {
        recipe = initialProductIngredientMap[productId];
      }

      const findIng = (reqId: number | string): Ingredient | undefined => {
        let match = ingredients.find((i) => String(i.id) === String(reqId));
        if (match) return match;
        const strId = String(reqId).toLowerCase();
        match = ingredients.find(
          (i) =>
            i.name.toLowerCase().includes(strId) ||
            (i.tag && i.tag.toLowerCase() === strId) ||
            (i.category && i.category.toLowerCase() === strId)
        );
        if (match) return match;
        if (prod.category) {
          const pCat = prod.category.toLowerCase();
          match = ingredients.find((i) => i.category && i.category.toLowerCase() === pCat);
        }
        return match;
      };

      if (recipe && recipe.length > 0) {
        let minStock = Infinity;
        for (const req of recipe) {
          const ing = findIng(req.ingredientId);
          if (!ing) return 0;
          const available = Math.floor(ing.stock / (req.amount || 1));
          if (available < minStock) {
            minStock = available;
          }
        }
        return minStock === Infinity ? 0 : Math.max(0, minStock);
      }

      if (prod.category) {
        const pCat = prod.category.toLowerCase();
        if (pCat === 'minuman') return null;

        const matchingIng = ingredients.find(
          (i) => i.category && i.category.toLowerCase() === pCat
        );
        if (matchingIng) {
          return Math.max(0, matchingIng.stock);
        }
      }

      return null;
    },
    [productIngredientMap, ingredients, products]
  );

  const getAvailableStockForProduct = useCallback(
    (productId: number, currentCart: CartItem[] = cart): number | null => {
      const prod = products.find((p) => String(p.id) === String(productId));
      if (!prod) return null;

      let recipe = productIngredientMap[productId] || productIngredientMap[Number(productId)];
      if ((!recipe || recipe.length === 0) && initialProductIngredientMap[productId]?.length) {
        recipe = initialProductIngredientMap[productId];
      }

      const findIng = (reqId: number | string): Ingredient | undefined => {
        let match = ingredients.find((i) => String(i.id) === String(reqId));
        if (match) return match;
        const strId = String(reqId).toLowerCase();
        match = ingredients.find(
          (i) =>
            i.name.toLowerCase().includes(strId) ||
            (i.tag && i.tag.toLowerCase() === strId) ||
            (i.category && i.category.toLowerCase() === strId)
        );
        if (match) return match;
        if (prod.category) {
          const pCat = prod.category.toLowerCase();
          match = ingredients.find((i) => i.category && i.category.toLowerCase() === pCat);
        }
        return match;
      };

      if (recipe && recipe.length > 0) {
        let minStock = Infinity;
        for (const req of recipe) {
          const ing = findIng(req.ingredientId);
          if (!ing) return 0;
          const reserved = currentCart
            .filter((item) => String(item.product.id) !== String(productId))
            .reduce((sum, item) => {
              const r = (
                productIngredientMap[item.product.id] ||
                initialProductIngredientMap[item.product.id] ||
                []
              ).find((x) => String(x.ingredientId) === String(req.ingredientId));
              return sum + (r ? (r.amount || 1) * item.quantity : 0);
            }, 0);
          const availableStock = ing.stock - reserved;
          if (availableStock <= 0) return 0;
          const portions = Math.floor(availableStock / (req.amount || 1));
          if (portions < minStock) {
            minStock = portions;
          }
        }
        return minStock === Infinity ? 0 : Math.max(0, minStock);
      }

      if (prod.category) {
        const pCat = prod.category.toLowerCase();
        if (pCat === 'minuman') return null;

        const matchingIng = ingredients.find(
          (i) => i.category && i.category.toLowerCase() === pCat
        );
        if (matchingIng) {
          const reserved = currentCart
            .filter((item) => String(item.product.id) !== String(productId))
            .reduce((sum, item) => {
              if (item.product.category.toLowerCase() === pCat) {
                return sum + item.quantity;
              }
              return sum;
            }, 0);
          return Math.max(0, matchingIng.stock - reserved);
        }
      }

      return null;
    },
    [productIngredientMap, ingredients, cart, products]
  );

  const setProductRecipe = useCallback((productId: number, recipe: RecipeItem[]) => {
    setProductIngredientMap((prev) => ({
      ...prev,
      [productId]: recipe,
    }));
    api.setProductRecipe(productId, recipe).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (setProductRecipe):', err);
    });
  }, []);

  const adjustStock = useCallback((id: number, delta: number) => {
    setIngredients((prev) =>
      prev.map((ing) => (ing.id === id ? { ...ing, stock: Math.max(0, ing.stock + delta) } : ing))
    );
    api.adjustIngredientStock(id, { delta }).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (adjustStock):', err);
    });
  }, []);

  const setExactStock = useCallback((id: number, val: number) => {
    setIngredients((prev) =>
      prev.map((ing) => (ing.id === id ? { ...ing, stock: Math.max(0, val) } : ing))
    );
    api.adjustIngredientStock(id, { exactStock: val }).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (setExactStock):', err);
    });
  }, []);

  const addIngredient = useCallback((item: Omit<Ingredient, 'id'> | Ingredient) => {
    setIngredients((prev) => {
      const newId = 'id' in item && item.id ? item.id : (Math.max(0, ...prev.map((i) => i.id)) + 1);
      const newIng: Ingredient = {
        ...item,
        id: newId,
        initialStock: item.initialStock ?? item.stock,
      };
      api.createIngredient(newIng).catch((err) => {
        setIsOnline(false);
        console.warn('Background sync failed (createIngredient):', err);
      });
      return [...prev, newIng];
    });
    showToast('Bahan baku baru berhasil ditambahkan');
  }, [showToast]);

  const updateIngredient = useCallback((item: Ingredient) => {
    setIngredients((prev) => prev.map((ing) => (ing.id === item.id ? item : ing)));
    api.updateIngredient(item.id, item).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (updateIngredient):', err);
    });
    showToast(`Bahan baku "${item.name}" berhasil diperbarui`);
  }, [showToast]);

  const deleteIngredient = useCallback((id: number) => {
    setIngredients((prev) => prev.filter((ing) => ing.id !== id));
    setProductIngredientMap((prev) => {
      const nextMap: Record<number, RecipeItem[]> = {};
      for (const [key, list] of Object.entries(prev)) {
        nextMap[Number(key)] = list.filter((item) => item.ingredientId !== id);
      }
      return nextMap;
    });
    api.deleteIngredient(id).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (deleteIngredient):', err);
    });
    showToast('Bahan baku berhasil dihapus');
  }, [showToast]);

  const quickRestockAll = useCallback(() => {
    setIngredients((prev) =>
      prev.map((ing) => ({
        ...ing,
        stock: ing.initialStock ?? 20,
      }))
    );
    setProducts((prev) =>
      prev.map((p) => ({
        ...p,
        isAvailable: true,
      }))
    );
    api.restockAllIngredients().catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (restockAll):', err);
    });
    showToast('Stok bahan baku harian dipulihkan ke kuota penuh.');
  }, [showToast]);

  const addProduct = useCallback(
    (product: Omit<Product, 'id'> | Product) => {
      setProducts((prev) => {
        const newId = 'id' in product && product.id ? product.id : (Math.max(0, ...prev.map((p) => p.id)) + 1);
        const newProd: Product = {
          ...product,
          id: newId,
        };
        api.createProduct(newProd).catch((err) => {
          setIsOnline(false);
          console.warn('Background sync failed (createProduct):', err);
        });
        return [...prev, newProd];
      });
      showToast('Menu baru berhasil ditambahkan');
    },
    [showToast]
  );

  const updateProduct = useCallback((product: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === product.id ? product : p)));
    api.updateProduct(product.id, {
      ...product,
      recipe: productIngredientMap[product.id] || [],
    }).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (updateProduct):', err);
    });
    showToast(`Menu "${product.name}" berhasil diperbarui`);
  }, [productIngredientMap, showToast]);

  const deleteProduct = useCallback((id: number) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    api.deleteProduct(id).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (deleteProduct):', err);
    });
    showToast('Menu berhasil dihapus');
  }, [showToast]);

  const toggleProductAvailability = useCallback((id: number) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isAvailable: !p.isAvailable } : p))
    );
    api.toggleProductAvailability(id).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (toggleProductAvailability):', err);
    });
  }, []);

  const addCategory = useCallback((cat: Category) => {
    setCategories((prev) => {
      if (prev.some((c) => c.id === cat.id)) return prev;
      return [...prev, cat];
    });
    api.createCategory(cat).catch((err) => {
      setIsOnline(false);
      console.warn('Background sync failed (createCategory):', err);
    });
  }, []);

  const deleteCategory = useCallback(
    (id: string) => {
      const protectedIds = ['semua', 'ayam', 'nila', 'lele', 'tambahan', 'minuman'];
      if (protectedIds.includes(id.toLowerCase())) {
        showToast('Kategori utama sistem tidak dapat dihapus.');
        return;
      }

      setCategories((prev) => prev.filter((c) => c.id.toLowerCase() !== id.toLowerCase()));

      setProducts((prev) =>
        prev.map((p) =>
          p.category && p.category.toLowerCase() === id.toLowerCase()
            ? { ...p, category: 'tambahan' }
            : p
        )
      );

      api.deleteCategory(id).catch((err) => {
        setIsOnline(false);
        console.warn('Background sync failed (deleteCategory):', err);
      });

      showToast('Kategori berhasil dihapus.');
    },
    [showToast]
  );

  const addToCart = useCallback(
    (product: Product) => {
      const maxStock = getProductStock(product.id);
      if (maxStock !== null && maxStock <= 0) {
        showToast(`Stok ${product.name} telah habis!`);
        return;
      }
      const existing = cart.find((item) => item.product.id === product.id);
      const targetQty = (existing ? existing.quantity : 0) + 1;
      if (maxStock !== null && targetQty > maxStock) {
        showToast(`Batas stok ${product.name} tercapai (${maxStock})`);
        return;
      }
      const recipe = productIngredientMap[product.id] || [];
      for (const req of recipe) {
        const ing = ingredients.find((i) => i.id === req.ingredientId);
        if (!ing) {
          showToast('Stok bahan baku tidak mencukupi untuk menambah menu ini.');
          return;
        }
        const reserved = cart
          .filter((item) => item.product.id !== product.id)
          .reduce((sum, item) => {
            const r = (productIngredientMap[item.product.id] || []).find(
              (x) => x.ingredientId === req.ingredientId
            );
            return sum + (r ? r.amount * item.quantity : 0);
          }, 0);
        const needed = req.amount * targetQty;
        if (ing.stock - reserved < needed) {
          showToast('Stok bahan baku tidak mencukupi untuk menambah menu ini.');
          return;
        }
      }
      setCart((prev) => {
        const itemExists = prev.find((item) => item.product.id === product.id);
        if (itemExists) {
          return prev.map((item) =>
            item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
          );
        }
        return [...prev, { product, quantity: 1 }];
      });
    },
    [cart, getProductStock, productIngredientMap, ingredients, showToast]
  );

  const updateCartQty = useCallback(
    (productId: number, delta: number) => {
      const item = cart.find((c) => c.product.id === productId);
      if (!item) return;
      const nextQty = item.quantity + delta;
      if (nextQty <= 0) {
        setCart((prev) => prev.filter((c) => c.product.id !== productId));
        return;
      }
      if (delta > 0) {
        const maxStock = getProductStock(productId);
        if (maxStock !== null && nextQty > maxStock) {
          showToast(`Batas stok tercapai (${maxStock})`);
          return;
        }
        const recipe = productIngredientMap[productId] || [];
        for (const req of recipe) {
          const ing = ingredients.find((i) => i.id === req.ingredientId);
          if (!ing) {
            showToast('Stok bahan baku tidak mencukupi untuk menambah menu ini.');
            return;
          }
          const reserved = cart
            .filter((c) => c.product.id !== productId)
            .reduce((sum, c) => {
              const r = (productIngredientMap[c.product.id] || []).find(
                (x) => x.ingredientId === req.ingredientId
              );
              return sum + (r ? r.amount * c.quantity : 0);
            }, 0);
          const needed = req.amount * nextQty;
          if (ing.stock - reserved < needed) {
            showToast('Stok bahan baku tidak mencukupi untuk menambah menu ini.');
            return;
          }
        }
      }
      setCart((prev) =>
        prev.map((c) => (c.product.id === productId ? { ...c, quantity: nextQty } : c))
      );
    },
    [cart, getProductStock, productIngredientMap, ingredients, showToast]
  );

  const updateCartItemNote = useCallback((productId: number, note: string) => {
    setCart((prev) =>
      prev.map((c) => (c.product.id === productId ? { ...c, note } : c))
    );
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setCustomerNote('');
  }, []);

  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }, [cart]);

  const cartTotalItems = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const addQueueOrder = useCallback((order: QueueOrder) => {
    setQueueOrders((prev) => [...prev, order]);
  }, []);

  // Total ingredient usage of a list of items, based on the product recipes
  const getIngredientDemand = useCallback(
    (items: CartItem[]): Record<number, number> => {
      const demand: Record<number, number> = {};
      for (const item of items) {
        let recipe =
          productIngredientMap[item.product.id] ||
          initialProductIngredientMap[item.product.id] ||
          [];
        if (recipe.length === 0 && item.product.category) {
          const pCat = item.product.category.toLowerCase();
          const matchingIng = ingredients.find(
            (i) => i.category && i.category.toLowerCase() === pCat
          );
          if (matchingIng) {
            recipe = [{ ingredientId: matchingIng.id, amount: 1 }];
          }
        }
        for (const req of recipe) {
          demand[req.ingredientId] = (demand[req.ingredientId] || 0) + req.amount * item.quantity;
        }
      }
      return demand;
    },
    [productIngredientMap, ingredients]
  );

  // Updates stock in this browser only. The backend changes its own stock when it
  // processes the order, so this must not call the adjust-stock API (no double deduction).
  const applyLocalStockChange = useCallback((demand: Record<number, number>, direction: 1 | -1) => {
    setIngredients((prev) =>
      prev.map((ing) =>
        demand[ing.id] ? { ...ing, stock: Math.max(0, ing.stock + direction * demand[ing.id]) } : ing
      )
    );
  }, []);

  const refreshIngredientsFromServer = useCallback(() => {
    api
      .getIngredients()
      .then((list) => {
        if (list.length > 0) setIngredients(list);
      })
      .catch(() => {
        // Keep the local stock if the refresh fails
      });
  }, []);

  // Queue actions the screen does not wait for: kept when offline, reported when refused
  const sendInBackground = useCallback(
    (orderId: string, op: Extract<OutboxOp, 'completeOrder' | 'deliverOrder' | 'billOrder' | 'reopenOrder'>) => {
      if (orderId.startsWith('LOCAL-')) return;
      sendOrQueue(orderId, op, [orderId]).catch((err) => {
        showToast(`Gagal memperbarui pesanan: ${errorMessage(err)}`);
      });
    },
    [showToast]
  );

  const placeOrder = useCallback(async (): Promise<QueueOrder | null> => {
    if (cart.length === 0) return null;

    const items = cart.map((item) => ({ ...item }));
    const demand = getIngredientDemand(items);
    for (const [ingIdStr, needed] of Object.entries(demand)) {
      const ing = ingredients.find((i) => i.id === Number(ingIdStr));
      if (!ing || ing.stock < needed) {
        showToast('Stok bahan baku tidak mencukupi untuk memproses pesanan!');
        return null;
      }
    }

    const note = customerNote.trim() || undefined;
    const createdAt = new Date().toISOString();
    const clientId = newClientId('Q-C');
    let saved: QueueOrder | null;

    try {
      saved = await sendOrQueue(clientId, 'placeOrder', [
        {
          orderType,
          customerNote: note,
          total: cartSubtotal,
          items: items.map((i) => ({
            productId: i.product.id,
            productName: i.product.name,
            productPrice: i.product.price,
            quantity: i.quantity,
            note: i.note,
          })),
          clientId,
          createdAt,
        },
      ]);
    } catch (err) {
      showToast(`Gagal memproses pesanan: ${errorMessage(err)}`);
      return null;
    }
    setIsOnline(saved !== null);

    let order: QueueOrder;
    if (saved) {
      // Use the server's number and total so the screen matches the report
      order = { ...saved, items, createdAt, customerNote: note, paymentStatus: 'unpaid' };
    } else {
      const todayStr = createdAt.slice(0, 10);
      const usedNumbers = [
        ...queueOrders.filter((q) => q.createdAt.startsWith(todayStr)).map((q) => q.orderNumber),
        ...transactions.filter((t) => t.timestamp.startsWith(todayStr)).map((t) => t.orderNumber),
      ];
      order = {
        id: clientId,
        orderNumber: Math.max(0, ...usedNumbers) + 1,
        orderType,
        items,
        total: cartSubtotal,
        paymentMethod: 'cash',
        status: 'active',
        createdAt,
        customerNote: note,
        paymentStatus: 'unpaid',
        localOnly: true,
      };
    }

    applyLocalStockChange(demand, -1);
    if (!order.localOnly) refreshIngredientsFromServer();
    setQueueOrders((prev) => [...prev, order]);
    clearCart();
    // The next order must not inherit a delivery-app channel by accident
    setOrderType('dine_in');
    showToast(`Pesanan ${formatOrderNumber(order.orderNumber)} masuk antrean (belum bayar)`);
    return order;
  }, [
    cart,
    cartSubtotal,
    customerNote,
    orderType,
    ingredients,
    queueOrders,
    transactions,
    getIngredientDemand,
    applyLocalStockChange,
    refreshIngredientsFromServer,
    clearCart,
    showToast,
  ]);

  const payQueueOrder = useCallback(
    async (
      orderId: string,
      payment: { paymentMethod: PaymentMethod; cashReceived: number }
    ): Promise<Transaction | null> => {
      const order = queueOrders.find((q) => q.id === orderId);
      if (!order || order.paymentStatus !== 'unpaid') return null;

      const isCash = payment.paymentMethod === 'cash';
      const cashReceived = isCash ? payment.cashReceived : order.total;
      if (isCash && cashReceived < order.total) {
        showToast('Nominal uang tunai yang diterima kurang!');
        return null;
      }
      const change = isCash ? cashReceived - order.total : 0;

      const paidAt = new Date().toISOString();
      let txId: string = newClientId('TX-C');
      if (!orderId.startsWith('LOCAL-')) {
        try {
          const res = await sendOrQueue(
            orderId,
            'payOrder',
            [orderId, { paymentMethod: payment.paymentMethod, cashReceived, clientTxId: txId, paidAt }],
            txId
          );
          if (res) txId = res.transaction.id;
          setIsOnline(res !== null);
        } catch (err) {
          showToast(`Gagal memproses pembayaran: ${errorMessage(err)}`);
          return null;
        }
      }

      const tx: Transaction = {
        id: txId,
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        items: order.items,
        total: order.total,
        paymentMethod: payment.paymentMethod,
        cashReceived,
        change,
        timestamp: paidAt,
        customerNote: order.customerNote,
      };
      setTransactions((prev) => [tx, ...prev]);
      setQueueOrders((prev) =>
        prev.map((q) =>
          q.id === orderId
            ? {
                ...q,
                paymentStatus: 'paid',
                paymentMethod: payment.paymentMethod,
                // Paid at the cashier: the order is done and goes back to Sudah Diantarkan
                status: q.status === 'billing' ? 'delivered' : q.status,
              }
            : q
        )
      );

      showToast(
        `Pesanan ${formatOrderNumber(order.orderNumber)} LUNAS (${paymentCode(payment.paymentMethod)}). Kembalian: Rp ${change.toLocaleString('id-ID')}`
      );
      return tx;
    },
    [queueOrders, showToast]
  );

  const cancelQueueOrder = useCallback(
    async (orderId: string): Promise<boolean> => {
      const order = queueOrders.find((q) => q.id === orderId);
      if (!order || order.paymentStatus !== 'unpaid') return false;

      let syncedWithServer = false;
      if (!orderId.startsWith('LOCAL-')) {
        try {
          syncedWithServer = (await sendOrQueue(orderId, 'cancelOrder', [orderId])) !== null;
          setIsOnline(syncedWithServer);
        } catch (err) {
          showToast(`Gagal membatalkan pesanan: ${errorMessage(err)}`);
          return false;
        }
      }

      applyLocalStockChange(getIngredientDemand(order.items), 1);
      if (syncedWithServer) refreshIngredientsFromServer();
      setQueueOrders((prev) => prev.filter((q) => q.id !== orderId));
      showToast(`Pesanan ${formatOrderNumber(order.orderNumber)} dibatalkan, stok dikembalikan`);
      return true;
    },
    [queueOrders, getIngredientDemand, applyLocalStockChange, refreshIngredientsFromServer, showToast]
  );

  const completeQueueOrder = useCallback(
    (orderId: string) => {
      setQueueOrders((prev) =>
        prev.map((q) => (q.id === orderId ? { ...q, status: 'completed' } : q))
      );
      sendInBackground(orderId, 'completeOrder');
    },
    [sendInBackground]
  );

  const deliverQueueOrder = useCallback(
    (orderId: string) => {
      setQueueOrders((prev) =>
        prev.map((q) => (q.id === orderId ? { ...q, status: 'delivered' } : q))
      );
      sendInBackground(orderId, 'deliverOrder');
    },
    [sendInBackground]
  );

  const sendQueueOrderToPayment = useCallback(
    (orderId: string) => {
      const order = queueOrders.find((q) => q.id === orderId);
      if (!order || order.paymentStatus !== 'unpaid') return;
      setQueueOrders((prev) =>
        prev.map((q) => (q.id === orderId ? { ...q, status: 'billing' } : q))
      );
      sendInBackground(orderId, 'billOrder');
    },
    [queueOrders, sendInBackground]
  );

  const reopenQueueOrder = useCallback(
    (id: string) => {
      const order = queueOrders.find((q) => q.id === id);
      if (!order) return;
      setQueueOrders((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: 'active' } : q))
      );
      sendInBackground(id, 'reopenOrder');
      showToast(`Pesanan ${formatOrderNumber(order.orderNumber)} kembali ke Antrean Aktif`);
    },
    [queueOrders, showToast, sendInBackground]
  );

  const addTransaction = useCallback(
    (tx: Transaction) => {
      setTransactions((prev) => [tx, ...prev]);
      api.createOrder({
        orderType: tx.orderType,
        paymentMethod: tx.paymentMethod,
        cashReceived: tx.cashReceived,
        customerNote: tx.customerNote,
        total: tx.total,
        items: tx.items.map((i) => ({
          productId: i.product.id,
          productName: i.product.name,
          productPrice: i.product.price,
          quantity: i.quantity,
          note: i.note,
        })),
      }).catch((err) => {
        setIsOnline(false);
        console.warn('Background sync failed (createOrder):', err);
      });
    },
    []
  );

  const voidTransaction = useCallback(
    (txId: string, reason?: string) => {
      const target = transactions.find((t) => t.id === txId);
      if (!target || target.isVoided) return;

      // Restore stock locally only: the backend restores its own stock when it
      // processes the void, so calling the adjust-stock API here would add it twice.
      const restored: Record<number, number> = {};
      for (const item of target.items) {
        const recipe = productIngredientMap[item.product.id] || [];
        for (const req of recipe) {
          restored[req.ingredientId] = (restored[req.ingredientId] || 0) + req.amount * item.quantity;
        }
      }
      applyLocalStockChange(restored, 1);

      setQueueOrders((prev) =>
        prev.map((q) => (q.orderNumber === target.orderNumber ? { ...q, status: 'completed' } : q))
      );

      setTransactions((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                isVoided: true,
                voidReason: reason || 'Dibatalkan oleh kasir',
                voidedAt: new Date().toISOString(),
              }
            : t
        )
      );

      // A void of a payment that is still waiting has to be sent after that payment
      const orderKey = getOutbox().find((e) => e.txId === txId)?.orderId ?? txId;
      sendOrQueue(orderKey, 'voidTransaction', [txId, reason], txId)
        .then((res) => {
          if (res) refreshIngredientsFromServer();
        })
        .catch((err) => {
          showToast(`Gagal membatalkan transaksi di server: ${errorMessage(err)}`);
        });

      showToast(`Transaksi #${target.orderNumber} berhasil dibatalkan dan stok dikembalikan.`);
    },
    [transactions, productIngredientMap, applyLocalStockChange, refreshIngredientsFromServer, showToast]
  );

  const restoreDatabaseState = useCallback(
    (data: {
      ingredients?: Ingredient[];
      products?: Product[];
      categories?: Category[];
      productIngredientMap?: Record<number, RecipeItem[]>;
      transactions?: Transaction[];
      queueOrders?: QueueOrder[];
    }) => {
      if (data.ingredients) setIngredients(data.ingredients);
      if (data.products) setProducts(data.products);
      if (data.categories) setCategories(data.categories);
      if (data.productIngredientMap) setProductIngredientMap(data.productIngredientMap);
      if (data.transactions) setTransactions(data.transactions);
      if (data.queueOrders) setQueueOrders(data.queueOrders);
    },
    []
  );

  const value: PosContextType = {
    isOnline,
    unsentCount: outbox.length,
    syncError: refused ? errorMessage(refused) : null,
    discardUnsent,
    ingredients,
    setIngredients,
    adjustStock,
    setExactStock,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    quickRestockAll,

    products,
    setProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    toggleProductAvailability,

    categories,
    addCategory,
    deleteCategory,

    productIngredientMap,
    setProductRecipe,
    getProductStock,
    getAvailableStockForProduct,

    cart,
    orderType,
    setOrderType,
    customerNote,
    setCustomerNote,
    addToCart,
    updateCartQty,
    updateCartItemNote,
    removeFromCart,
    clearCart,
    cartSubtotal,
    cartTotalItems,

    queueOrders,
    setQueueOrders,
    addQueueOrder,
    completeQueueOrder,
    reopenQueueOrder,
    deliverQueueOrder,
    sendQueueOrderToPayment,
    placeOrder,
    payQueueOrder,
    cancelQueueOrder,

    transactions,
    setTransactions,
    addTransaction,
    voidTransaction,

    restoreDatabaseState,

    activeTab,
    setActiveTab,
    manageSubTab,
    setManageSubTab,

    toast,
    showToast,

    isAddIngredientModalOpen,
    setIsAddIngredientModalOpen,
    isAddMenuModalOpen,
    setIsAddMenuModalOpen,
    editingIngredient,
    setEditingIngredient,
    editingProduct,
    setEditingProduct,
    activeQueueCount,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
};

export const usePos = (): PosContextType => {
  const context = useContext(PosContext);
  if (!context) {
    throw new Error('usePos must be used within a PosProvider');
  }
  return context;
};
