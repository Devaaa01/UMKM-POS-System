// Proposed shared helper for FS review. No changes to the existing frontend.
export type AnalyticsTransaction = {
  timestamp: string;
  total: number;
  isVoided?: boolean;
  items: readonly { quantity: number }[];
};
export type DateRange = { start: string; end: string }; // inclusive WIB calendar dates
export type HourBucket = { hour: number; orderCount: number; totalOmset: number; portionsSold: number };
const wib = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});

export function wibParts(timestamp: string): { date: string; hour: number } | null {
  // SQL DATETIME/TIMESTAMP without an offset represents WIB per dataset/backend contract.
  const plain = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/;
  const aware = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;
  if (!plain.test(timestamp) && !aware.test(timestamp)) return null;
  const instant = new Date(plain.test(timestamp) ? timestamp.replace(' ','T')+'+07:00' : timestamp);
  if (!Number.isFinite(instant.getTime())) return null;
  const values = Object.fromEntries(wib.formatToParts(instant).map(p=>[p.type,p.value]));
  return {date:`${values.year}-${values.month}-${values.day}`,hour:Number(values.hour)};
}
function dayOffset(date: string, offset: number): string {
  const d = new Date(date+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+offset); return d.toISOString().slice(0,10);
}
export function timeframeRange(timeframe:'24h'|'7d'|'30d'|'12m', now = new Date()): DateRange {
  const end = wibParts(now.toISOString())!.date;
  if (timeframe==='24h') return {start:end,end}; // existing UI semantics: today, not rolling 24h
  if (timeframe==='7d') return {start:dayOffset(end,-6),end};
  if (timeframe==='30d') return {start:dayOffset(end,-29),end};
  const [year,month,day] = end.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year-1,month,0)).getUTCDate();
  return {start:`${year-1}-${String(month).padStart(2,'0')}-${String(Math.min(day,lastDay)).padStart(2,'0')}`,end};
}
export function dashboardMetrics(transactions: readonly AnalyticsTransaction[], range: DateRange) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(range.start)||!/^\d{4}-\d{2}-\d{2}$/.test(range.end)||range.start>range.end) throw new Error('Invalid date range');
  const hourly: HourBucket[] = Array.from({length:24},(_,hour)=>({hour,orderCount:0,totalOmset:0,portionsSold:0}));
  let totalOmset=0, orderCount=0, portionsSold=0, invalidRows=0;
  for (const tx of transactions) {
    if (tx.isVoided) continue;
    const parts=wibParts(tx.timestamp);
    if (!parts) {invalidRows++;continue;}
    if (parts.date<range.start||parts.date>range.end) continue;
    if (!Number.isSafeInteger(tx.total)||tx.total<0||!Array.isArray(tx.items)||!tx.items.length||tx.items.some(i=>!Number.isSafeInteger(i.quantity)||i.quantity<=0)) {invalidRows++;continue;}
    const units=tx.items.reduce((n,i)=>n+i.quantity,0);
    totalOmset+=tx.total; orderCount++; portionsSold+=units;
    const bucket=hourly[parts.hour]; bucket.orderCount++; bucket.totalOmset+=tx.total; bucket.portionsSold+=units;
  }
  const maxCount=Math.max(...hourly.map(h=>h.orderCount));
  return {totalOmset,orderCount,portionsSold,avgOrder:orderCount?Math.round(totalOmset/orderCount):0,hourly,peakHours:maxCount?hourly.filter(h=>h.orderCount===maxCount).map(h=>h.hour):[],invalidRows};
}
