// The six ways a sale reaches the shop, and how each one is named and paid
import { OrderType, PaymentMethod } from '../types';

const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  dine_in: 'Makan Sini',
  takeaway: 'Bungkus',
  whatsapp: 'WhatsApp',
  grabfood: 'GrabFood',
  shopeefood: 'ShopeeFood',
  gofood: 'GoFood',
};

/** In the order they are shown on screen. */
export const ORDER_TYPES = Object.keys(ORDER_TYPE_LABELS) as OrderType[];

export const orderTypeLabel = (type: OrderType): string => ORDER_TYPE_LABELS[type] ?? type;

/** Longer wording used at the top of a receipt. */
export const receiptTypeLabel = (type: OrderType): string =>
  type === 'dine_in' ? 'Makan di Tempat' : type === 'takeaway' ? 'Bungkus (Takeaway)' : orderTypeLabel(type);

/** Delivery apps collect the money themselves: no cash or QRIS at the counter. */
export const isAppOrder = (type: OrderType): boolean =>
  type === 'grabfood' || type === 'shopeefood' || type === 'gofood';

export const paymentLabel = (method: PaymentMethod): string =>
  method === 'cash' ? 'Tunai' : method === 'platform' ? 'Aplikasi' : 'QRIS';

/** Upper-case form used on printed receipts. */
export const paymentCode = (method: PaymentMethod): string =>
  method === 'platform' ? 'APLIKASI' : method.toUpperCase();
