import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLedger, InsufficientTokensError, DEFAULT_ALLOCATION } from '../ledger.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DB_URL = 'http://127.0.0.1:4000/server/data';
let proc, ledger;

async function post(sql, params = []) {
  const r = await fetch(`${DB_URL}/database/query`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ db: 't', sql, params }),
  });
  const d = await r.json();
  if (!r.ok || d.ok === false) throw new Error(d.error || `HTTP ${r.status}`);
  return d.rows || [];
}
const db = {
  all: (s, p) => post(s, p),
  get: async (s, p) => (await post(s, p))[0] || null,
  run: async (s, p) => { await post(s, p); },
};

before(async () => {
  fs.rmSync('/tmp/moody-ai-integration.db', { force: true });
  proc = spawn('python3', [path.join(here, 'mock-db.py')], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await post('SELECT 1'); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  ledger = createLedger(db);
  await ledger.ensureSchema();
  await ledger.ensureSchema(); // idempotent
});
after(() => proc?.kill());

test('new account gets 10,000,000 tokens', async () => {
  const s = await ledger.stats(1);
  assert.equal(DEFAULT_ALLOCATION, 10_000_000);
  assert.deepEqual([s.allocation, s.used, s.reserved, s.remaining], [10_000_000, 0, 0, 10_000_000]);
});

test('existing account allocations are preserved when ensuring an account', async () => {
  await db.run('INSERT INTO moody_token_accounts (user_id, allocation, created_at, updated_at) VALUES (?, ?, ?, ?)', [9, 50_000_000, 1, 1]);
  await ledger.ensureAccount(9);
  assert.equal((await ledger.stats(9)).allocation, 50_000_000);
});

test('reserve + settle records input/output separately and frees the unused hold', async () => {
  const r = await ledger.reserve(2, 10_000, { source: 'chat', provider: 'p', model: 'm' });
  assert.equal((await ledger.stats(2)).remaining, 10_000_000 - 10_000);
  await ledger.settle(r.id, { inputTokens: 1200, outputTokens: 300 });
  const s = await ledger.stats(2);
  assert.deepEqual([s.inputUsed, s.outputUsed, s.used, s.reserved, s.remaining], [1200, 300, 1500, 0, 10_000_000 - 1500]);
  await ledger.settle(r.id, { inputTokens: 999, outputTokens: 999 }); // idempotent: no double charge
  assert.equal((await ledger.stats(2)).used, 1500);
});

test('release charges nothing; history is kept', async () => {
  const r = await ledger.reserve(3, 5000);
  await ledger.release(r.id);
  const s = await ledger.stats(3);
  assert.deepEqual([s.used, s.reserved], [0, 0]);
  const r2 = await ledger.reserve(3, 100);
  await ledger.settle(r2.id, { inputTokens: 40, outputTokens: 10, estimated: true, status: 'partial' });
  const h = await ledger.history(3);
  assert.equal(h.length, 1);
  assert.equal(h[0].estimated, 1);
  assert.equal((await ledger.stats(3)).estimatedUsed, 50);
});

test('concurrent reservations never overspend', async () => {
  await ledger.ensureAccount(4);
  await ledger.setAllocation(4, 1000, { adminId: 99, reason: 'test' });
  const results = await Promise.allSettled(Array.from({ length: 25 }, () => ledger.reserve(4, 100)));
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(ok, 10);
  assert.ok(rejected.every((r) => r.reason instanceof InsufficientTokensError));
  const s = await ledger.stats(4);
  assert.deepEqual([s.reserved, s.remaining], [1000, 0]);
});

test('actual usage beyond the hold is recorded honestly and blocks further requests', async () => {
  await ledger.ensureAccount(5);
  await ledger.setAllocation(5, 100);
  const r = await ledger.reserve(5, 100);
  await ledger.settle(r.id, { inputTokens: 150, outputTokens: 50 });
  const s = await ledger.stats(5);
  assert.equal(s.used, 200);
  assert.equal(s.remaining, 0);
  await assert.rejects(ledger.reserve(5, 1), InsufficientTokensError);
});

test('admin adjustment is atomic, audited, and floors at zero', async () => {
  await ledger.ensureAccount(6);
  await ledger.adjustAllocation(6, 5000, { adminId: 1, reason: 'bonus' });
  assert.equal((await ledger.stats(6)).allocation, 10_005_000);
  await ledger.adjustAllocation(6, -999_999_999, { adminId: 1 });
  assert.equal((await ledger.stats(6)).allocation, 0);
  assert.equal((await db.all('SELECT * FROM moody_token_adjustments WHERE user_id = 6')).length, 2);
});

test('expireStale releases only abandoned holds and never touches usage', async () => {
  await ledger.ensureAccount(7);
  const r = await ledger.reserve(7, 777);
  await ledger.expireStale(-1);
  const s = await ledger.stats(7);
  assert.deepEqual([s.reserved, s.used], [0, 0]);
  assert.equal((await db.get('SELECT state FROM moody_token_reservations WHERE id = ?', [r.id])).state, 'released');
});

test('invalid amounts are rejected', async () => {
  await assert.rejects(ledger.reserve(8, 0), RangeError);
  await assert.rejects(ledger.reserve(8, -5), RangeError);
});
