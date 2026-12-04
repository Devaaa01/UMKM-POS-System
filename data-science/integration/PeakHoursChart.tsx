import React, { useMemo } from 'react';
import { dashboardMetrics, type AnalyticsTransaction, type DateRange } from './dashboardMetrics';

// Proposed component, to be copied into frontend by FS after review.
export function PeakHoursChart({transactions,range}: {transactions: readonly AnalyticsTransaction[];range:DateRange}) {
  const {hourly,peakHours,orderCount,invalidRows}=useMemo(()=>dashboardMetrics(transactions,range),[transactions,range.start,range.end]);
  const maximum=Math.max(1,...hourly.map(h=>h.orderCount));
  const label=(hour:number)=>`${String(hour).padStart(2,'0')}:00–${String(hour).padStart(2,'0')}:59`;
  return <section className="bg-surface border border-border rounded-2xl p-4 shadow-2xs space-y-3">
    <h3 className="text-sm font-bold text-ink">Jam Tersibuk (Peak Hours)</h3>
    <p className="text-xs text-ink-secondary">{range.start} – {range.end} · WIB · transaksi tidak dibatalkan</p>
    {invalidRows>0 && <p role="alert" className="text-xs text-rose-700">{invalidRows} transaksi tidak valid; periksa sumber data sebelum menggunakan angka.</p>}
    {!orderCount ? <p className="text-sm text-ink-secondary">Tidak ada transaksi sah pada periode ini.</p> : <>
      <p className="text-xs font-semibold text-ink">Jam tersibuk: {peakHours.map(label).join(', ')} WIB · {maximum.toLocaleString('id-ID')} transaksi per jam tersebut</p>
      <div className="overflow-x-auto"><div className="flex items-end gap-1 min-w-[560px] h-40" role="img" aria-label={hourly.map(h=>`${label(h.hour)}: ${h.orderCount} transaksi`).join('; ')}>
        {hourly.map(h=><div key={h.hour} className="flex-1 flex flex-col justify-end items-center h-full gap-1">
          <div className="flex-1 w-full flex items-end"><div className={`w-full rounded-t ${peakHours.includes(h.hour)?'bg-accent':'bg-amber-400'}`} style={{height:`${100*h.orderCount/maximum}%`}} title={`${label(h.hour)}: ${h.orderCount} transaksi`}/></div>
          <span className="text-[10px] text-ink-secondary">{String(h.hour).padStart(2,'0')}</span>
        </div>)}
      </div></div>
      <details><summary className="text-xs cursor-pointer text-ink-secondary">Lihat data per jam</summary><table className="w-full text-xs"><thead><tr><th scope="col">Jam WIB</th><th scope="col">Transaksi</th><th scope="col">Omzet (Rp)</th></tr></thead><tbody>{hourly.map(h=><tr key={h.hour}><td>{label(h.hour)}</td><td className="text-right">{h.orderCount}</td><td className="text-right">{h.totalOmset.toLocaleString('id-ID')}</td></tr>)}</tbody></table></details>
    </>}
  </section>;
}
