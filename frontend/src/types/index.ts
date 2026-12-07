export type OrderType = 'dine_in' | 'takeaway' | 'whatsapp' | 'grabfood' | 'shopeefood' | 'gofood';
/** 'platform' = money collected by a delivery app. */
export type PaymentMethod = 'cash' | 'qris' | 'platform';
// active = cooking, delivered = with the customer, billing = sent to the cashier (Pembayaran).
// 'completed' is the former "Selesai Disajikan" stage, still found in older data.
export type QueueStatus = 'active' | 'completed' | 'delivered' | 'billing';
export type PaymentStatus = 'unpaid' | 'paid';
export type ActiveTab = 'dashboard' | 'cashier' | 'queue' | 'manage' | 'reports';
export type ManageSubTab = 'stock' | 'menu';

export interface Ingredient {
  id: number;
  name: string;
  category: string;
  stock: number;
  unit: string;
  tag: string;
  minStock: number;
  initialStock?: number;
}

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  image?: string;
  isAvailable: boolean;
  tag: string;
}

export interface RecipeItem {
  ingredientId: number;
  amount: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  note?: string;
}

export interface QueueOrder {
  id: string;
  orderNumber: number;
  orderType: OrderType;
  items: CartItem[];
  total: number;
  paymentMethod: PaymentMethod;
  status: QueueStatus;
  createdAt: string;
  customerNote?: string;
  /** 'unpaid' = already in the kitchen queue, paid later. Missing on older data (treated as paid). */
  paymentStatus?: PaymentStatus;
  /** Created while the backend was unreachable; exists only in this browser. */
  localOnly?: boolean;
}

export interface Transaction {
  id: string;
  orderNumber: number;
  orderType: OrderType;
  items: CartItem[];
  total: number;
  paymentMethod: PaymentMethod;
  cashReceived?: number;
  change?: number;
  timestamp: string;
  customerNote?: string;
  isVoided?: boolean;
  voidReason?: string;
  voidedAt?: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface SalesOverviewData {
  timeframe: string;
  totalSales: number;
  completedOrders: number;
  portionsSold: number;
  averageSpend: number;
}
