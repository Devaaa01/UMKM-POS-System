import { ApiError, type AiAnswer } from '../../../services/api';

export interface AiProblem {
  message: string;
  tone: 'warning' | 'error';
  retry: boolean;
  waitSeconds?: number;
  hint?: string;
  /** A summary built without AI, sent by the server along with some errors. */
  fallback?: AiAnswer;
}

export function describeAiError(err: unknown): AiProblem {
  const status = err instanceof ApiError ? err.status : 0;
  const data = ((err instanceof ApiError && err.data) || {}) as { error?: string; fallback?: AiAnswer | null };
  const rejected = data.error === 'ai_service_rejected';
  // The AI is busy or slow: a warning. Anything that needs fixing: an error
  const busy =
    status === 429 ||
    status === 504 ||
    (status === 502 && !rejected) ||
    data.error === 'upstream_unavailable';

  return {
    message: status === 0 ? 'Tidak bisa terhubung ke server.' : (err as ApiError).message,
    tone: busy ? 'warning' : 'error',
    retry: ![400, 401, 403, 422].includes(status) && !rejected,
    waitSeconds: status === 429 ? 60 : undefined,
    hint: status === 422 ? 'Laporkan ke tim AI.' : undefined,
    fallback: data.fallback?.summary ? data.fallback : undefined,
  };
}

export function sourceLabel(source: AiAnswer['source']): string {
  if (source === 'gemini') return 'Dibuat AI';
  if (source === 'cache') return 'Tersimpan hari ini';
  return 'Ringkasan otomatis (bukan AI)';
}

export function timeWib(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  return `${new Date(ms + 7 * 3600_000).toISOString().slice(11, 16).replace(':', '.')} WIB`;
}

/** The emergency login without a server cannot use the AI. */
export const isOfflineToken = (token: string | null): boolean => !!token && token.startsWith('offline-');
