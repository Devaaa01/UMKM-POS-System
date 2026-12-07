// Tests for src/services/outbox.ts. Run: npx tsx test-outbox.ts (no backend needed)
import { api, ApiError } from './src/services/api';
import {
  discardRejected,
  flushOutbox,
  getOutbox,
  isPending,
  sendOrQueue,
  sendStamp,
} from './src/services/outbox';

const storage: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (key: string) => storage[key] ?? null,
  setItem: (key: string, val: string) => {
    storage[key] = val;
  },
};

// Fake server: records every call, and fails with `fail(op, id)` when that returns an error
let calls: string[] = [];
let fail: (op: string, id: string) => ApiError | null = () => null;
for (const op of ['placeOrder', 'payOrder', 'completeOrder'] as const) {
  (api as any)[op] = async (arg: any) => {
    const id = typeof arg === 'string' ? arg : arg.clientId;
    calls.push(`${op}:${id}`);
    const error = fail(op, id);
    if (error) throw error;
    return { op, id };
  };
}

const offline = () => new ApiError('Failed to fetch', 0);
const order = (id: string) => [{ clientId: id, items: [] }] as any;
const reset = () => {
  delete storage.pos_outbox;
  calls = [];
  fail = () => null;
};

let failures = 0;
const check = (ok: boolean, name: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
};

async function main() {
  reset();
  const sent = await sendOrQueue('A', 'placeOrder', order('A'));
  check(sent !== null && getOutbox().length === 0, 'online: sent at once, nothing kept');

  reset();
  fail = offline;
  check((await sendOrQueue('A', 'placeOrder', order('A'))) === null, 'offline: returns null');
  await sendOrQueue('A', 'payOrder', ['A', {}] as any, 'TX-1');
  check(calls.length === 1 && getOutbox().length === 2, 'later action waits behind the first one');
  check(isPending('A') && isPending('TX-1') && !isPending('B'), 'order and transaction are pending');
  check((await flushOutbox()) === 0 && getOutbox().length === 2, 'flush while offline keeps all');

  fail = () => null;
  calls = [];
  const [first, second] = await Promise.all([flushOutbox(), flushOutbox()]);
  check(first === 2 && second === 2 && getOutbox().length === 0, 'back online: everything sent');
  check(calls.join() === 'placeOrder:A,payOrder:A', 'sent once each, in the original order');

  reset();
  for (const status of [401, 500]) {
    fail = () => new ApiError('x', status);
    await sendOrQueue(`S${status}`, 'completeOrder', [`S${status}`]);
  }
  check(getOutbox().length === 2, 'expired session and server fault are retried later');
  fail = () => new ApiError('Insufficient stock', 400);
  let thrown = false;
  await sendOrQueue('C', 'placeOrder', order('C')).catch(() => (thrown = true));
  check(thrown && !isPending('C'), 'a refusal while online is thrown, not kept');

  reset();
  fail = offline;
  await sendOrQueue('A', 'placeOrder', order('A'));
  await sendOrQueue('A', 'payOrder', ['A', {}] as any, 'TX-1');
  await sendOrQueue('B', 'placeOrder', order('B'));
  fail = (_, id) => (id === 'A' ? new ApiError('Insufficient stock', 400) : null);
  calls = [];
  check((await flushOutbox()) === 1, 'refused order does not stop other orders');
  check(calls.join() === 'placeOrder:A,placeOrder:B', 'nothing is sent after a refused action');
  check(getOutbox()[0].error === 'Insufficient stock', 'the reason is kept');
  discardRejected();
  check(getOutbox().length === 0, 'discard removes the refused order and what waits behind it');

  reset();
  fail = offline;
  await sendOrQueue('A', 'payOrder', ['A', {}] as any, 'TX-1');
  fail = () => new ApiError("Order A is already paid", 400);
  check((await flushOutbox()) === 1 && getOutbox().length === 0, '"already paid" counts as sent');

  reset();
  const before = sendStamp();
  const running = sendOrQueue('A', 'completeOrder', ['A']);
  check(sendStamp() === null, 'stamp is null while sending');
  await running;
  check(sendStamp() !== null && sendStamp() !== before, 'stamp changes after sending');

  console.log(failures === 0 ? '\nAll outbox tests passed' : `\n${failures} test(s) failed`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
