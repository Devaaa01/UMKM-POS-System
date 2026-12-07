// Order actions that must survive a lost connection. When one cannot reach the server it is
// kept in this browser and sent again, in the same order per order, until the server has it.
import { api, ApiError } from './api';

type Api = typeof api;
export type OutboxOp =
  | 'placeOrder'
  | 'payOrder'
  | 'cancelOrder'
  | 'completeOrder'
  | 'deliverOrder'
  | 'billOrder'
  | 'reopenOrder'
  | 'voidTransaction';

export interface OutboxEntry {
  key: string;
  orderId: string;
  /** Set when the action creates or changes a transaction. */
  txId?: string;
  op: OutboxOp;
  args: unknown[];
  /** The server's reason when it refused the action. */
  error?: string;
}

const STORAGE_KEY = 'pos_outbox';

/** An id made here, so the server can recognise a request that is sent twice. */
export const newClientId = (prefix: 'Q-C' | 'TX-C'): string =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const getOutbox = (): OutboxEntry[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as OutboxEntry[];
  } catch {
    return [];
  }
};

let listener: ((entries: OutboxEntry[]) => void) | null = null;

export const onOutboxChange = (next: (entries: OutboxEntry[]) => void): (() => void) => {
  listener = next;
  // Another tab of this browser may be the one that sends or adds an entry
  const fromOtherTab = () => next(getOutbox());
  if (typeof window !== 'undefined') window.addEventListener('storage', fromOtherTab);
  return () => {
    listener = null;
    if (typeof window !== 'undefined') window.removeEventListener('storage', fromOtherTab);
  };
};

const save = (entries: OutboxEntry[]): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  listener?.(entries);
};

/** True while an order or transaction has something the server does not have yet. */
export const isPending = (id: string): boolean =>
  getOutbox().some((e) => e.orderId === id || e.txId === id);

let sending = 0;
let version = 0;

/**
 * Changes whenever an action is sent, and is null while one is on its way. A poll compares it
 * before and after, so an older server answer never overwrites a newer action.
 */
export const sendStamp = (): number | null => (sending > 0 ? null : version);

const call = async (entry: OutboxEntry): Promise<unknown> => {
  sending++;
  version++;
  try {
    return await (api[entry.op] as (...args: unknown[]) => Promise<unknown>)(...entry.args);
  } finally {
    sending--;
    version++;
  }
};

// No answer, a server fault or an expired session: the same request can succeed later
const canRetry = (err: unknown): boolean =>
  err instanceof ApiError && (err.status === 0 || err.status === 401 || err.status >= 500);

// The server is already in the state this action wanted (e.g. only the answer got lost)
const alreadyDone = (op: OutboxOp, message: string): boolean =>
  ((op === 'payOrder' || op === 'billOrder') && /already paid/.test(message)) ||
  (op === 'cancelOrder' && /already cancelled/.test(message)) ||
  (op === 'voidTransaction' && /already voided/.test(message));

/**
 * Sends an action now, or keeps it for later. Returns null when it was kept; throws when the
 * server refused it.
 */
export async function sendOrQueue<K extends OutboxOp>(
  orderId: string,
  op: K,
  args: Parameters<Api[K]>,
  txId?: string
): Promise<Awaited<ReturnType<Api[K]>> | null> {
  const entry: OutboxEntry = { key: newClientId('Q-C'), orderId, txId, op, args };
  // Something older for this order is still waiting, so this one has to wait behind it
  if (!getOutbox().some((e) => e.orderId === orderId)) {
    try {
      return (await call(entry)) as Awaited<ReturnType<Api[K]>>;
    } catch (err) {
      if (!canRetry(err)) throw err;
    }
  }
  save([...getOutbox(), entry]);
  return null;
}

let flushing: Promise<number> | null = null;

const flush = async (): Promise<number> => {
  let sent = 0;
  const blocked = new Set<string>();
  const remove = (key: string) => save(getOutbox().filter((e) => e.key !== key));

  for (const entry of getOutbox()) {
    if (blocked.has(entry.orderId)) continue;
    try {
      await call(entry);
    } catch (err) {
      if (canRetry(err)) break;
      const message = err instanceof Error ? err.message : String(err);
      if (!alreadyDone(entry.op, message)) {
        blocked.add(entry.orderId);
        save(getOutbox().map((e) => (e.key === entry.key ? { ...e, error: message } : e)));
        continue;
      }
    }
    remove(entry.key);
    sent++;
  }
  return sent;
};

/** Sends what is waiting. Resolves to the number of actions the server now has. */
export const flushOutbox = (): Promise<number> => {
  if (!flushing) {
    flushing = flush().finally(() => {
      flushing = null;
    });
  }
  return flushing;
};

/** Drops the orders the server refused, including what waits behind the refused action. */
export const discardRejected = (): void => {
  const refused = new Set(getOutbox().filter((e) => e.error).map((e) => e.orderId));
  save(getOutbox().filter((e) => !refused.has(e.orderId)));
};
