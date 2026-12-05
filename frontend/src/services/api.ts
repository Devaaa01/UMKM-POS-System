import {
  CartItem,
  Category,
  Ingredient,
  PaymentMethod,
  Product,
  QueueOrder,
  RecipeItem,
  Transaction,
} from '../types';

export interface HealthResponse {
  status: string;
  timestamp: string;
  driver: string;
  database_fallback?: boolean;
}

export interface User {
  id: number;
  name: string;
  username: string;
  role: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface ReportsSummary {
  period: string;
  total_omset: number;
  order_count: number;
  portions_sold: number;
  avg_order: number;
}

export type AiPeriod = 'today' | '7days' | 'month';

export interface AiAnswer {
  summary: string;
  highlights: string[];
  recommendations: string[];
  spoken_summary: string;
  in_scope: boolean;
  source: 'gemini' | 'cache' | 'rule_based';
  model: string | null;
  generated_at: string;
}

export interface MenuSuggestionResponse {
  items: { product_id: number; name: string; price: number; category: string | null }[];
  strategy: 'co_occurrence' | 'popularity' | null;
  generated_at: string;
}

export interface OrderCreatePayload {
  orderType?: string;
  order_type?: string;
  paymentMethod?: string;
  payment_method?: string;
  cashReceived?: number;
  cash_received?: number;
  customerNote?: string;
  customer_note?: string;
  total?: number;
  items: Array<{
    productId?: number;
    product_id?: number;
    productName?: string;
    product_name?: string;
    productPrice?: number;
    product_price?: number;
    quantity: number;
    note?: string;
    product?: Partial<Product>;
  }>;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number = 0, data: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let customBaseUrl: string | null = null;
let authToken: string | null = null;

export const setApiBaseUrl = (url: string | null): void => {
  customBaseUrl = url ? url.replace(/\/+$/, '') : null;
};

export const setAuthToken = (token: string | null): void => {
  authToken = token;
};

let onUnauthorized: (() => void) | null = null;

// Called when the server no longer accepts the session
export const setUnauthorizedHandler = (handler: (() => void) | null): void => {
  onUnauthorized = handler;
};

export const getApiBaseUrl = (): string => {
  if (customBaseUrl) return customBaseUrl;
  const envUrl = (import.meta as unknown as { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim() !== '') {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return '/api';
    }
  }
  return 'http://127.0.0.1:8000/api';
};

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (authToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  try {
    const res = await fetch(url, { ...options, headers });
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await res.json() : await res.text();

    if (!res.ok) {
      if (res.status === 401 && cleanEndpoint !== '/auth/login') onUnauthorized?.();
      const errorMsg =
        (typeof data === 'object' && data !== null && ('error' in data || 'message' in data))
          ? (data as { error?: string; message?: string }).message || (data as { error?: string }).error || 'Request failed'
          : `HTTP ${res.status}: ${res.statusText}`;
      throw new ApiError(errorMsg, res.status, data);
    }

    return data as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Network request failed';
    throw new ApiError(msg, 0, err);
  }
}

// Data transformation helpers
const mapIngredient = (item: Record<string, unknown>): Ingredient => ({
  id: Number(item.id),
  name: String(item.name || ''),
  category: String(item.category || ''),
  stock: Number(item.stock || 0),
  unit: String(item.unit || 'porsi'),
  tag: String(item.tag || ''),
  minStock: Number(item.min_stock ?? item.minStock ?? 5),
  initialStock: Number(item.initial_stock ?? item.initialStock ?? item.stock ?? 20),
});

const mapProduct = (item: Record<string, unknown>): Product => ({
  id: Number(item.id),
  name: String(item.name || ''),
  category: String(item.category || ''),
  price: Number(item.price || 0),
  description: String(item.description || ''),
  image: item.image ? String(item.image) : undefined,
  isAvailable: Boolean(item.is_available ?? item.isAvailable ?? 1),
  tag: String(item.tag || ''),
});

const mapLineItems = (items: unknown): CartItem[] =>
  Array.isArray(items)
    ? items.map((i: Record<string, unknown>) => ({
        product: {
          id: Number(i.product_id ?? i.productId ?? 0),
          name: String(i.product_name ?? i.name ?? ''),
          price: Number(i.product_price ?? i.price ?? 0),
          category: '',
          description: '',
          isAvailable: true,
          tag: '',
        },
        quantity: Number(i.quantity || 1),
        note: i.note ? String(i.note) : undefined,
      }))
    : [];

const mapOrder = (o: Record<string, unknown>): QueueOrder => ({
  id: String(o.id),
  orderNumber: Number(o.order_number ?? o.orderNumber ?? 0),
  orderType: (o.order_type || o.orderType || 'dine_in') as QueueOrder['orderType'],
  total: Number(o.total || 0),
  paymentMethod: (o.payment_method || o.paymentMethod || 'cash') as QueueOrder['paymentMethod'],
  status: (o.status || 'active') as QueueOrder['status'],
  createdAt: String(o.created_at || o.createdAt || new Date().toISOString()),
  customerNote: o.customer_note ? String(o.customer_note) : undefined,
  paymentStatus: o.payment_status === 'unpaid' || o.payment_status === 'paid' ? o.payment_status : undefined,
  items: mapLineItems(o.items),
});

const mapTransaction = (t: Record<string, unknown>): Transaction => ({
  id: String(t.id),
  orderNumber: Number(t.order_number ?? t.orderNumber ?? 0),
  orderType: (t.order_type || t.orderType || 'dine_in') as Transaction['orderType'],
  total: Number(t.total || 0),
  paymentMethod: (t.payment_method || t.paymentMethod || 'cash') as Transaction['paymentMethod'],
  cashReceived: t.cash_received !== undefined && t.cash_received !== null ? Number(t.cash_received) : undefined,
  change: Number(t.change_amount ?? t.change ?? 0),
  timestamp: String(t.created_at || t.timestamp || new Date().toISOString()),
  customerNote: t.customer_note ? String(t.customer_note) : undefined,
  isVoided: Boolean(t.is_voided ?? t.isVoided),
  voidReason: t.void_reason ? String(t.void_reason) : undefined,
  voidedAt: t.voided_at ? String(t.voided_at) : undefined,
  items: mapLineItems(t.items),
});

const toOrderItemsPayload = (items: OrderCreatePayload['items']) =>
  (items || []).map((item) => ({
    product_id: item.product_id ?? item.productId ?? item.product?.id,
    product_name: item.product_name ?? item.productName ?? item.product?.name,
    product_price: item.product_price ?? item.productPrice ?? item.product?.price,
    quantity: item.quantity,
    note: item.note ?? '',
  }));

export const api = {
  setAuthToken,
  // 1. Health
  checkHealth: async (): Promise<HealthResponse> => {
    return request<HealthResponse>('/health');
  },

  // 2. Auth
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const res = await request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (res.token) setAuthToken(res.token);
    return res;
  },

  getMe: async (token?: string): Promise<User> => {
    const customHeaders: Record<string, string> = {};
    if (token) customHeaders['Authorization'] = `Bearer ${token}`;
    return request<User>('/auth/me', { headers: customHeaders });
  },

  // 3. Ingredients
  getIngredients: async (): Promise<Ingredient[]> => {
    const list = await request<Record<string, unknown>[]>('/ingredients');
    return Array.isArray(list) ? list.map(mapIngredient) : [];
  },

  createIngredient: async (data: Partial<Ingredient> & { min_stock?: number; initial_stock?: number }): Promise<Ingredient> => {
    const payload = {
      name: data.name,
      category: data.category,
      stock: data.stock ?? 0,
      initial_stock: data.initialStock ?? data.initial_stock ?? data.stock ?? 20,
      unit: data.unit ?? 'porsi',
      tag: data.tag ?? '',
      min_stock: data.minStock ?? data.min_stock ?? 5,
    };
    const res = await request<Record<string, unknown>>('/ingredients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return mapIngredient(res);
  },

  updateIngredient: async (id: number, data: Partial<Ingredient> & { min_stock?: number; initial_stock?: number }): Promise<Ingredient> => {
    const payload: Record<string, unknown> = {};
    if (data.name !== undefined) payload.name = data.name;
    if (data.category !== undefined) payload.category = data.category;
    if (data.stock !== undefined) payload.stock = data.stock;
    if (data.initialStock !== undefined || data.initial_stock !== undefined) {
      payload.initial_stock = data.initialStock ?? data.initial_stock;
    }
    if (data.unit !== undefined) payload.unit = data.unit;
    if (data.tag !== undefined) payload.tag = data.tag;
    if (data.minStock !== undefined || data.min_stock !== undefined) {
      payload.min_stock = data.minStock ?? data.min_stock;
    }
    const res = await request<Record<string, unknown>>(`/ingredients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return mapIngredient(res);
  },

  deleteIngredient: async (id: number): Promise<{ success: boolean; id: number }> => {
    return request<{ success: boolean; id: number }>(`/ingredients/${id}`, {
      method: 'DELETE',
    });
  },

  adjustIngredientStock: async (
    id: number,
    deltaOrExact: number | { delta?: number; exactStock?: number }
  ): Promise<Ingredient> => {
    const body = typeof deltaOrExact === 'number'
      ? { delta: deltaOrExact }
      : deltaOrExact;
    const res = await request<Record<string, unknown>>(`/ingredients/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return mapIngredient(res);
  },

  restockAllIngredients: async (): Promise<Ingredient[]> => {
    const list = await request<Record<string, unknown>[]>('/ingredients/restock-all', {
      method: 'POST',
    });
    return Array.isArray(list) ? list.map(mapIngredient) : [];
  },

  // 4. Products
  getProducts: async (): Promise<Product[]> => {
    const list = await request<Record<string, unknown>[]>('/products');
    return Array.isArray(list) ? list.map(mapProduct) : [];
  },

  createProduct: async (
    data: Partial<Product> & { is_available?: number | boolean; recipe?: Array<{ ingredient_id?: number; ingredientId?: number; amount: number }> }
  ): Promise<Product> => {
    const payload = {
      name: data.name,
      category: data.category,
      price: data.price,
      description: data.description ?? '',
      image: data.image ?? '',
      is_available: data.isAvailable !== undefined ? (data.isAvailable ? 1 : 0) : (data.is_available ?? 1),
      tag: data.tag ?? '',
      recipe: (data.recipe || []).map((r) => ({
        ingredient_id: r.ingredientId ?? r.ingredient_id,
        amount: r.amount,
      })),
    };
    const res = await request<Record<string, unknown>>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return mapProduct(res);
  },

  updateProduct: async (
    id: number,
    data: Partial<Product> & { is_available?: number | boolean; recipe?: Array<{ ingredient_id?: number; ingredientId?: number; amount: number }> }
  ): Promise<Product> => {
    const payload: Record<string, unknown> = {};
    if (data.name !== undefined) payload.name = data.name;
    if (data.category !== undefined) payload.category = data.category;
    if (data.price !== undefined) payload.price = data.price;
    if (data.description !== undefined) payload.description = data.description;
    if (data.image !== undefined) payload.image = data.image;
    if (data.isAvailable !== undefined) payload.is_available = data.isAvailable ? 1 : 0;
    else if (data.is_available !== undefined) payload.is_available = data.is_available;
    if (data.tag !== undefined) payload.tag = data.tag;
    if (data.recipe !== undefined) {
      payload.recipe = data.recipe.map((r) => ({
        ingredient_id: r.ingredientId ?? r.ingredient_id,
        amount: r.amount,
      }));
    }
    const res = await request<Record<string, unknown>>(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return mapProduct(res);
  },

  deleteProduct: async (id: number): Promise<{ success: boolean; id: number }> => {
    return request<{ success: boolean; id: number }>(`/products/${id}`, {
      method: 'DELETE',
    });
  },

  toggleProductAvailability: async (id: number): Promise<Product> => {
    const res = await request<Record<string, unknown>>(`/products/${id}/toggle`, {
      method: 'POST',
    });
    return mapProduct(res);
  },

  setProductRecipe: async (id: number, recipe: RecipeItem[] | Array<{ ingredient_id?: number; ingredientId?: number; amount: number }>): Promise<Product> => {
    const payload = recipe.map((r) => ({
      ingredient_id: 'ingredientId' in r ? r.ingredientId : r.ingredient_id,
      amount: r.amount,
    }));
    const res = await request<Record<string, unknown>>(`/products/${id}/recipe`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return mapProduct(res);
  },

  // 5. Categories
  getCategories: async (): Promise<Category[]> => {
    return request<Category[]>('/categories');
  },

  createCategory: async (data: { id: string; name: string }): Promise<Category> => {
    return request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteCategory: async (id: string): Promise<{ status: string; id: string }> => {
    return request<{ status: string; id: string }>(`/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // 6. Orders
  getOrders: async (status: string = 'active'): Promise<QueueOrder[]> => {
    const list = await request<Array<Record<string, unknown>>>(`/orders?status=${encodeURIComponent(status)}`);
    return Array.isArray(list) ? list.map(mapOrder) : [];
  },

  createOrder: async (orderData: OrderCreatePayload): Promise<{ order: QueueOrder; transaction: Transaction }> => {
    const payload = {
      order_type: orderData.order_type || orderData.orderType || 'dine_in',
      payment_method: orderData.payment_method || orderData.paymentMethod || 'cash',
      cash_received: orderData.cash_received ?? orderData.cashReceived,
      customer_note: orderData.customer_note ?? orderData.customerNote ?? '',
      total: orderData.total,
      items: toOrderItemsPayload(orderData.items),
    };
    return request<{ order: QueueOrder; transaction: Transaction }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Open bill: the order goes to the kitchen queue first and is paid later
  placeOrder: async (
    orderData: Pick<OrderCreatePayload, 'orderType' | 'customerNote' | 'total' | 'items'> & {
      clientId?: string;
      createdAt?: string;
    }
  ): Promise<QueueOrder> => {
    const res = await request<{ order: Record<string, unknown> }>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        order_type: orderData.orderType || 'dine_in',
        customer_note: orderData.customerNote ?? '',
        total: orderData.total,
        pay_later: true,
        client_id: orderData.clientId,
        created_at: orderData.createdAt,
        items: toOrderItemsPayload(orderData.items),
      }),
    });
    return mapOrder(res.order);
  },

  payOrder: async (
    id: string,
    payment: { paymentMethod: PaymentMethod; cashReceived?: number; clientTxId?: string; paidAt?: string }
  ): Promise<{ order: QueueOrder; transaction: Transaction }> => {
    const res = await request<{ order: Record<string, unknown>; transaction: Record<string, unknown> }>(
      `/orders/${encodeURIComponent(id)}/pay`,
      {
        method: 'POST',
        body: JSON.stringify({
          payment_method: payment.paymentMethod,
          cash_received: payment.cashReceived,
          client_tx_id: payment.clientTxId,
          paid_at: payment.paidAt,
        }),
      }
    );
    return { order: mapOrder(res.order), transaction: mapTransaction(res.transaction) };
  },

  cancelOrder: async (id: string): Promise<QueueOrder> => {
    const res = await request<Record<string, unknown>>(`/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    });
    return mapOrder(res);
  },

  completeOrder: async (id: string): Promise<QueueOrder> => {
    return request<QueueOrder>(`/orders/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
    });
  },

  deliverOrder: async (id: string): Promise<QueueOrder> => {
    const res = await request<Record<string, unknown>>(`/orders/${encodeURIComponent(id)}/deliver`, {
      method: 'POST',
    });
    return mapOrder(res);
  },

  // "Lanjut Pembayaran": a delivered, unpaid order moves to the Pembayaran tab
  billOrder: async (id: string): Promise<QueueOrder> => {
    const res = await request<Record<string, unknown>>(`/orders/${encodeURIComponent(id)}/bill`, {
      method: 'POST',
    });
    return mapOrder(res);
  },

  reopenOrder: async (id: string): Promise<QueueOrder> => {
    return request<QueueOrder>(`/orders/${encodeURIComponent(id)}/reopen`, {
      method: 'POST',
    });
  },

  // 7. Transactions
  getTransactions: async (period: string = 'today'): Promise<Transaction[]> => {
    const list = await request<Array<Record<string, unknown>>>(`/transactions?period=${encodeURIComponent(period)}`);
    return Array.isArray(list) ? list.map(mapTransaction) : [];
  },

  voidTransaction: async (id: string, reason?: string): Promise<Transaction> => {
    return request<Transaction>(`/transactions/${encodeURIComponent(id)}/void`, {
      method: 'POST',
      body: JSON.stringify({ void_reason: reason || 'Voided by cashier', reason: reason || 'Voided by cashier' }),
    });
  },

  // AI assistant (the backend adds the sales data and calls the AI service)
  aiInsight: (period: AiPeriod) =>
    request<AiAnswer>('/ai/insight', { method: 'POST', body: JSON.stringify({ period }) }),

  aiChat: (question: string, period: AiPeriod) =>
    request<AiAnswer>('/ai/chat', { method: 'POST', body: JSON.stringify({ question, period }) }),

  aiRecommendations: (productIds: number[], signal?: AbortSignal) =>
    request<MenuSuggestionResponse>('/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({ product_ids: productIds, limit: 3 }),
      signal,
    }),

  // 8. Reports Summary
  getReportsSummary: async (period: string = 'today'): Promise<ReportsSummary> => {
    return request<ReportsSummary>(`/reports/summary?period=${encodeURIComponent(period)}`);
  },

  // 9. Backup & Restore
  getDatabaseBackup: async (): Promise<Record<string, unknown>> => {
    return request<Record<string, unknown>>('/backup');
  },

  restoreDatabaseBackup: async (data: unknown): Promise<{ success: boolean }> => {
    return request<{ success: boolean }>('/backup/restore', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
