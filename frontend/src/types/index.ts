export type OrderType = 'dine_in' | 'takeaway';
export type PaymentMethod = 'cash' | 'qris';
export type QueueStatus = 'active' | 'completed';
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
