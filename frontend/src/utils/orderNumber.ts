/** Formats a daily order number the same way as the printed receipt, e.g. 7 -> "#007". */
export const formatOrderNumber = (orderNumber: number): string =>
  `#${String(orderNumber).padStart(3, '0')}`;
