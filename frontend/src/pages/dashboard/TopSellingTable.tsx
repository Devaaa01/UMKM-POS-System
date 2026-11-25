import React, { useState, useMemo } from 'react';
import { usePos } from '../../context/PosContext';
import { Product, Transaction } from '../../types';

export type TopSellingPeriod = 'today' | 'week' | 'month';

export interface TopSellingItem {
  name: string;
  sub: string;
  sold: number;
  rev: number;
  cat: string;
}

const topSellingData: Record<TopSellingPeriod, TopSellingItem[]> = {
  today: [
    { name: 'Ayam Paket Lengkap', sub: 'Nasi + Ayam + Tahu + Tempe', sold: 20, rev: 400000, cat: 'Paket' },
    { name: 'Nila Paket Lengkap', sub: 'Nasi + Nila + Tahu + Tempe', sold: 6, rev: 138000, cat: 'Paket' },
    { name: 'Lele Paket Lengkap', sub: 'Nasi + Lele + Tahu + Tempe', sold: 5, rev: 85000, cat: 'Paket' },
    { name: 'Ayam', sub: 'Ayam Goreng Cabe Ijo (Ala Carte)', sold: 6, rev: 90000, cat: 'Ayam' },
    { name: 'Es Teh Manis', sub: 'Es teh manis dingin segar', sold: 4, rev: 20000, cat: 'Minuman' },
  ],
  week: [
    { name: 'Ayam Paket Lengkap', sub: 'Nasi + Ayam + Tahu + Tempe', sold: 135, rev: 2700000, cat: 'Paket' },
    { name: 'Nila Paket Lengkap', sub: 'Nasi + Nila + Tahu + Tempe', sold: 42, rev: 966000, cat: 'Paket' },
    { name: 'Lele Paket Lengkap', sub: 'Nasi + Lele + Tahu + Tempe', sold: 36, rev: 612000, cat: 'Paket' },
    { name: 'Ayam', sub: 'Ayam Goreng Cabe Ijo (Ala Carte)', sold: 40, rev: 600000, cat: 'Ayam' },
    { name: 'Es Teh Manis', sub: 'Es teh manis dingin segar', sold: 28, rev: 140000, cat: 'Minuman' },
  ],
  month: [
    { name: 'Ayam Paket Lengkap', sub: 'Nasi + Ayam + Tahu + Tempe', sold: 580, rev: 11600000, cat: 'Paket' },
    { name: 'Nila Paket Lengkap', sub: 'Nasi + Nila + Tahu + Tempe', sold: 180, rev: 4140000, cat: 'Paket' },
    { name: 'Lele Paket Lengkap', sub: 'Nasi + Lele + Tahu + Tempe', sold: 150, rev: 2550000, cat: 'Paket' },
    { name: 'Ayam', sub: 'Ayam Goreng Cabe Ijo (Ala Carte)', sold: 165, rev: 2475000, cat: 'Ayam' },
    { name: 'Es Teh Manis', sub: 'Es teh manis dingin segar', sold: 120, rev: 600000, cat: 'Minuman' },
  ],
};

const parseTxDate = (timestamp: string): Date => {
  return new Date(
    timestamp.includes('/')
      ? timestamp.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')
      : timestamp.includes(' ') && !timestamp.includes('T')
      ? timestamp.replace(' ', 'T')
      : timestamp
  );
};

const isTxInPeriod = (t: Transaction, period: TopSellingPeriod): boolean => {
  const d = parseTxDate(t.timestamp);
  if (isNaN(d.getTime())) return true;
  const now = new Date();
  if (period === 'today') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return d >= startOfToday;
  }
  if (period === 'week') {
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return d >= sevenDaysAgo;
  }
  if (period === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return d >= startOfMonth;
  }
  return true;
};

interface TopSellingTableProps {
  className?: string;
}

export const TopSellingTable: React.FC<TopSellingTableProps> = ({
  className = 'lg:col-span-7 bg-surface border border-border rounded-2xl p-5 shadow-2xs space-y-3',
}) => {
  const { transactions, products } = usePos();
  const [period, setPeriod] = useState<TopSellingPeriod>('today');

  const liveItems = useMemo(() => {
    const validTxs = (transactions || []).filter(
      (t) => !t.isVoided && isTxInPeriod(t, period)
    );

    if (validTxs.length === 0) {
      return [];
    }

    const productMap = new Map<number, Product>();
    (products || []).forEach((p) => productMap.set(p.id, p));

    const aggMap = new Map<string, TopSellingItem>();

    for (const tx of validTxs) {
      for (const item of tx.items || []) {
        if (!item?.product) continue;
        const prodId = item.product.id;
        const refProd = productMap.get(prodId) || item.product;
        const key = refProd.name || `prod-${prodId}`;
        const qty = item.quantity || 0;
        const itemRev = (refProd.price || item.product.price || 0) * qty;

        const existing = aggMap.get(key);
        if (existing) {
          existing.sold += qty;
          existing.rev += itemRev;
        } else {
          aggMap.set(key, {
            name: refProd.name,
            sub: refProd.description || 'Menu favorit',
            sold: qty,
            rev: itemRev,
            cat: refProd.category || 'Menu',
          });
        }
      }
    }

    const sorted = Array.from(aggMap.values()).sort((a, b) => {
      if (b.sold !== a.sold) {
        return b.sold - a.sold;
      }
      return b.rev - a.rev;
    });

    return sorted.slice(0, 5);
  }, [transactions, products, period]);

  const items = liveItems.length > 0 ? liveItems : (topSellingData[period] || topSellingData.today);

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
            Menu Terlaris (Top Selling)
          </h3>
          <p className="text-[11px] text-ink-secondary">
            Berdasarkan volume penjualan dan pendapatan
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as TopSellingPeriod)}
            className="text-xs px-2.5 py-1 bg-subtle border border-border rounded-lg text-ink focus:bg-surface"
          >
            <option value="today">Hari Ini</option>
            <option value="week">Minggu Ini</option>
            <option value="month">Bulan Ini</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] font-semibold text-ink-secondary border-b border-border/80">
            <tr>
              <th className="py-2.5 px-2">Nama Menu</th>
              <th className="py-2.5 px-2 text-center">Porsi</th>
              <th className="py-2.5 px-2 text-right">Total Omset</th>
              <th className="py-2.5 px-2 text-right">Kategori</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {items.map((item, idx) => (
              <tr key={item.name} className="hover:bg-subtle/60 transition-colors">
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-subtle text-ink font-mono font-bold text-[10px] flex items-center justify-center border border-border">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-ink">{item.name}</div>
                      <div className="text-[10px] text-ink-secondary">{item.sub}</div>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-2 text-center font-mono font-semibold text-ink">
                  {item.sold}
                </td>
                <td className="py-2.5 px-2 text-right font-mono font-bold text-accent-text">
                  Rp {item.rev.toLocaleString('id-ID')}
                </td>
                <td className="py-2.5 px-2 text-right">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-subtle border border-border text-ink-secondary">
                    {item.cat}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
