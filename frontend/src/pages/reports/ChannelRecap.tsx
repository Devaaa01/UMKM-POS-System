import React from 'react';
import { PaymentMethod, Transaction } from '../../types';
import { ORDER_TYPES, orderTypeLabel, paymentLabel } from '../../utils/channels';

const METHODS: PaymentMethod[] = ['cash', 'qris', 'platform'];

const sum = (list: Transaction[]): number => list.reduce((acc, t) => acc + (t.total || 0), 0);
const rupiah = (value: number): string => `Rp ${value.toLocaleString('id-ID')}`;

/** Sales per channel and per payment method. Pass only transactions that are not voided. */
export const ChannelRecap: React.FC<{ transactions: Transaction[] }> = ({ transactions }) => (
  <div className="bg-surface border border-border p-3.5 rounded-xl space-y-2.5" id="rekap-channel">
    <h3 className="text-xs font-bold text-ink">Rekap per Jalur Penjualan</h3>
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      {ORDER_TYPES.map((type) => {
        const list = transactions.filter((t) => t.orderType === type);
        return (
          <div key={type} id={`rekap-channel-${type}`} className="bg-subtle border border-border rounded-lg p-2">
            <span className="text-[11px] text-ink-secondary block">{orderTypeLabel(type)}</span>
            <span className="text-xs font-mono font-bold text-ink block">{rupiah(sum(list))}</span>
            <span className="text-[10px] text-ink-tertiary block">{list.length} order</span>
          </div>
        );
      })}
    </div>
    <p className="text-[11px] text-ink-secondary" id="rekap-payment">
      {METHODS.map(
        (method) =>
          `${paymentLabel(method)}: ${rupiah(sum(transactions.filter((t) => t.paymentMethod === method)))}`
      ).join(' • ')}
    </p>
  </div>
);
