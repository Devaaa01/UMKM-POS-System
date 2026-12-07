// Tests for the AI assistant screens. Run: npx tsx test-ai.ts
import { api, ApiError } from './src/services/api';
import { describeAiError, sourceLabel, timeWib, isOfflineToken } from './src/pages/dashboard/ai/aiView';
import { pickSuggestions, suggestionTitle } from './src/pages/cashier/suggestions';
import { Product } from './src/types';

let failures = 0;
const check = (ok: boolean, name: string, detail: unknown = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};

const fallback = { summary: 'Omzet hari ini', source: 'rule_based' };
const err = (status: number, error?: string, extra: object = {}) =>
  new ApiError('Pesan dari server', status, error ? { error, message: 'Pesan dari server', ...extra } : null);

const product = (id: number, isAvailable = true): Product => ({
  id, name: `Menu ${id}`, category: '', price: 1000, description: '', isAvailable, tag: '',
});

async function run() {
  // ---------- API client ----------
  let sent: { url: string; body: any } = { url: '', body: null };
  let reply = { status: 200, body: {} as object };
  (global as any).fetch = async (url: string, options: RequestInit) => {
    sent = { url, body: JSON.parse(String(options.body)) };
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } });
  };
  await api.aiInsight('7days');
  check(sent.url.endsWith('/ai/insight') && JSON.stringify(sent.body) === '{"period":"7days"}', 'insight sends the period', sent);
  await api.aiChat('Jam sepi?', 'today');
  check(sent.url.endsWith('/ai/chat') && sent.body.question === 'Jam sepi?' && sent.body.period === 'today', 'chat sends question and period', sent);
  await api.aiRecommendations([4, 21]);
  check(sent.url.endsWith('/ai/recommendations') && JSON.stringify(sent.body) === '{"product_ids":[4,21],"limit":3}', 'recommendations send the cart ids', sent);
  reply = { status: 429, body: { error: 'rate_limited', message: 'Kuota habis.', fallback } };
  const caught = await api.aiInsight('today').catch((e) => e);
  check(describeAiError(caught).fallback?.summary === 'Omzet hari ini', 'the fallback summary survives an error', caught);

  // ---------- Error messages ----------
  const limited = describeAiError(err(429, 'rate_limited', { fallback }));
  check(limited.tone === 'warning' && limited.retry && limited.waitSeconds === 60, '429: warning, retry after 60 s', limited);
  const offline = describeAiError(new ApiError('Failed to fetch', 0));
  check(offline.message === 'Tidak bisa terhubung ke server.' && offline.retry, 'no connection: Indonesian message', offline);
  check(describeAiError(err(504, 'ai_service_timeout')).tone === 'warning', '504: warning');
  const unreachable = describeAiError(err(503, 'ai_service_unreachable'));
  check(unreachable.tone === 'error' && unreachable.retry && unreachable.message === 'Pesan dari server', '503 not running: server message, retry', unreachable);
  const rejected = describeAiError(err(502, 'ai_service_rejected'));
  check(!rejected.retry && rejected.tone === 'error', 'wrong key: no retry button', rejected);
  check(!describeAiError(err(403)).retry && !describeAiError(err(400)).retry, '400 and 403: no retry');
  check(describeAiError(err(422, 'invalid_request')).hint === 'Laporkan ke tim AI.', '422: report it');

  // ---------- Labels ----------
  check(sourceLabel('gemini') === 'Dibuat AI' && sourceLabel('cache') === 'Tersimpan hari ini' && sourceLabel('rule_based') === 'Ringkasan otomatis (bukan AI)', 'source labels');
  check(timeWib('2026-12-06T07:05:00Z') === '14.05 WIB' && timeWib('2026-12-06T14:05:00+07:00') === '14.05 WIB', 'time shown in WIB', timeWib('2026-12-06T07:05:00Z'));
  check(timeWib('bukan-tanggal') === '', 'a bad time is left out');
  check(isOfflineToken('offline-token-owner-1') && !isOfflineToken('abc123') && !isOfflineToken(null), 'offline login is recognised');

  // ---------- Menu suggestions ----------
  const products = [product(1), product(2), product(3, false), product(4), product(5), product(6)];
  const items = [9, 1, 2, 3, 4, 5, 6].map((id) => ({ product_id: id, name: '', price: 0, category: null }));
  const stock = (id: number) => (id === 4 ? 0 : null);
  const picked = pickSuggestions(items, products, [1], stock).map((p) => p.id);
  check(JSON.stringify(picked) === '[2,5,6]', 'skips unknown, in-cart, unavailable and sold-out menus; at most 3', picked);
  check(suggestionTitle('co_occurrence') === 'Sering dipesan bersama' && suggestionTitle('popularity') === 'Menu terlaris', 'titles follow the strategy');

  console.log(failures === 0 ? '\nAll AI screen tests passed' : `\n${failures} test(s) failed`);
  process.exit(failures === 0 ? 0 : 1);
}
run();
