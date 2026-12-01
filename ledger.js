/**
 * Moody AI · token ledger
 *
 * Design constraints: the database is an HTTP SQL service that executes ONE
 * statement per request and does not return affected-row counts, so there are
 * no multi-statement transactions. Atomicity therefore comes from single
 * conditional statements (SQLite serializes writes) which are verified by
 * reading the row back by its unique id.
 *
 * balance = allocation - SUM(usage) - SUM(active reservations)
 * Usage rows are append-only and never deleted or reset.
 */
import crypto from 'node:crypto';

export const DEFAULT_ALLOCATION = 10_000_000;

export const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS moody_token_accounts (
    user_id     INTEGER PRIMARY KEY,
    allocation  INTEGER NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS moody_token_reservations (
    id         TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL,
    amount     INTEGER NOT NULL CHECK (amount > 0),
    state      TEXT NOT NULL CHECK (state IN ('active','settled','released')),
    source     TEXT NOT NULL,
    provider   TEXT,
    model      TEXT,
    ref_id     TEXT,
    created_at INTEGER NOT NULL,
    closed_at  INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_token_res_user_state ON moody_token_reservations(user_id, state)`,
  `CREATE TABLE IF NOT EXISTS moody_token_usage (
    id             TEXT PRIMARY KEY,
    user_id        INTEGER NOT NULL,
    reservation_id TEXT,
    source         TEXT NOT NULL,
    provider       TEXT,
    model          TEXT,
    input_tokens   INTEGER NOT NULL DEFAULT 0,
    output_tokens  INTEGER NOT NULL DEFAULT 0,
    total_tokens   INTEGER NOT NULL DEFAULT 0,
    estimated      INTEGER NOT NULL DEFAULT 0,
    status         TEXT NOT NULL,
    ref_id         TEXT,
    created_at     INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_token_usage_user_time ON moody_token_usage(user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS moody_token_adjustments (
    id         TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL,
    admin_id   INTEGER,
    delta      INTEGER NOT NULL,
    reason     TEXT,
    created_at INTEGER NOT NULL
  )`,
];

const int = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.trunc(Number(v))) : 0);

export class InsufficientTokensError extends Error {
  constructor(stats, requested) {
    super('Insufficient token balance.');
    this.code = 'QUOTA_EXHAUSTED';
    this.stats = stats;
    this.requested = requested;
  }
}

/** @param db {{all:Function,get:Function,run:Function}} */
export function createLedger(db, { defaultAllocation = DEFAULT_ALLOCATION, now = () => Date.now() } = {}) {
  async function ensureSchema() {
    for (const sql of SCHEMA_SQL) await db.run(sql);
  }

  async function ensureAccount(userId) {
    const t = now();
    await db.run(
      'INSERT OR IGNORE INTO moody_token_accounts (user_id, allocation, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [userId, defaultAllocation, t, t],
    );
  }

  async function stats(userId) {
    await ensureAccount(userId);
    const row = await db.get(
      `SELECT a.allocation AS allocation,
        COALESCE((SELECT SUM(input_tokens)  FROM moody_token_usage WHERE user_id = a.user_id), 0) AS input_used,
        COALESCE((SELECT SUM(output_tokens) FROM moody_token_usage WHERE user_id = a.user_id), 0) AS output_used,
        COALESCE((SELECT SUM(total_tokens)  FROM moody_token_usage WHERE user_id = a.user_id), 0) AS used,
        COALESCE((SELECT SUM(total_tokens)  FROM moody_token_usage WHERE user_id = a.user_id AND estimated = 1), 0) AS estimated_used,
        COALESCE((SELECT SUM(amount) FROM moody_token_reservations WHERE user_id = a.user_id AND state = 'active'), 0) AS reserved
       FROM moody_token_accounts a WHERE a.user_id = ?`,
      [userId],
    );
    const allocation = Number(row.allocation), used = Number(row.used), reserved = Number(row.reserved);
    return {
      allocation,
      used,
      inputUsed: Number(row.input_used),
      outputUsed: Number(row.output_used),
      estimatedUsed: Number(row.estimated_used),
      reserved,
      remaining: Math.max(0, allocation - used - reserved),
    };
  }

  /** Atomically hold `amount` tokens. Throws InsufficientTokensError if not available. */
  async function reserve(userId, amount, { source = 'chat', provider = null, model = null, refId = null } = {}) {
    const need = int(amount);
    if (need <= 0) throw new RangeError('Reservation amount must be a positive integer.');
    await ensureAccount(userId);
    const id = crypto.randomUUID();
    await db.run(
      `INSERT INTO moody_token_reservations (id, user_id, amount, state, source, provider, model, ref_id, created_at)
       SELECT ?, a.user_id, ?, 'active', ?, ?, ?, ?, ?
       FROM moody_token_accounts a
       WHERE a.user_id = ?
         AND a.allocation
             - COALESCE((SELECT SUM(total_tokens) FROM moody_token_usage WHERE user_id = a.user_id), 0)
             - COALESCE((SELECT SUM(amount) FROM moody_token_reservations WHERE user_id = a.user_id AND state = 'active'), 0)
             >= ?`,
      [id, need, source, provider, model, refId, now(), userId, need],
    );
    const placed = await db.get('SELECT id FROM moody_token_reservations WHERE id = ?', [id]);
    if (!placed) throw new InsufficientTokensError(await stats(userId), need);
    return { id, userId, amount: need };
  }

  /**
   * Record actual usage and close the reservation. Idempotent per reservation.
   * Order matters: usage first, then close; a crash in between only over-holds
   * (safe) and is cleaned up by expireStale().
   */
  async function settle(reservationId, { inputTokens = 0, outputTokens = 0, estimated = false, status = 'ok', provider = null, model = null } = {}) {
    const res = await db.get('SELECT * FROM moody_token_reservations WHERE id = ?', [reservationId]);
    if (!res) throw new Error('Unknown reservation.');
    const inT = int(inputTokens), outT = int(outputTokens);
    const t = now();
    await db.run(
      `INSERT OR IGNORE INTO moody_token_usage
        (id, user_id, reservation_id, source, provider, model, input_tokens, output_tokens, total_tokens, estimated, status, ref_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['u:' + reservationId, res.user_id, reservationId, res.source, provider ?? res.provider, model ?? res.model,
        inT, outT, inT + outT, estimated ? 1 : 0, status, res.ref_id, t],
    );
    await db.run(
      `UPDATE moody_token_reservations SET state = 'settled', closed_at = ? WHERE id = ? AND state = 'active'`,
      [t, reservationId],
    );
    return { reservationId, inputTokens: inT, outputTokens: outT, totalTokens: inT + outT };
  }

  /** Release a hold without charging (e.g. provider failed before generating anything). */
  async function release(reservationId) {
    await db.run(
      `UPDATE moody_token_reservations SET state = 'released', closed_at = ? WHERE id = ? AND state = 'active'`,
      [now(), reservationId],
    );
  }

  /** Release holds abandoned by crashed requests. Never touches usage rows. */
  async function expireStale(maxAgeMs = 30 * 60 * 1000) {
    await db.run(
      `UPDATE moody_token_reservations SET state = 'released', closed_at = ?
       WHERE state = 'active' AND created_at < ?
         AND NOT EXISTS (SELECT 1 FROM moody_token_usage u WHERE u.reservation_id = moody_token_reservations.id)`,
      [now(), now() - maxAgeMs],
    );
  }

  async function history(userId, { limit = 50, before = null } = {}) {
    const lim = Math.min(200, Math.max(1, int(limit) || 50));
    return db.all(
      `SELECT id, source, provider, model, input_tokens, output_tokens, total_tokens, estimated, status, created_at
       FROM moody_token_usage WHERE user_id = ? ${before ? 'AND created_at < ?' : ''}
       ORDER BY created_at DESC LIMIT ${lim}`,
      before ? [userId, int(before)] : [userId],
    );
  }

  /** Admin: change allocation by delta (atomic, audited). Cannot go below zero. */
  async function adjustAllocation(userId, delta, { adminId = null, reason = '' } = {}) {
    const d = Math.trunc(Number(delta));
    if (!Number.isFinite(d) || d === 0) throw new RangeError('delta must be a non-zero integer.');
    await ensureAccount(userId);
    const t = now();
    await db.run(
      'UPDATE moody_token_accounts SET allocation = MAX(0, allocation + ?), updated_at = ? WHERE user_id = ?',
      [d, t, userId],
    );
    await db.run(
      'INSERT INTO moody_token_adjustments (id, user_id, admin_id, delta, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [crypto.randomUUID(), userId, adminId, d, String(reason).slice(0, 500), t],
    );
    return stats(userId);
  }

  async function setAllocation(userId, allocation, opts = {}) {
    await ensureAccount(userId);
    const row = await db.get('SELECT allocation FROM moody_token_accounts WHERE user_id = ?', [userId]);
    return adjustAllocation(userId, int(allocation) - Number(row.allocation), opts);
  }

  return { ensureSchema, ensureAccount, stats, reserve, settle, release, expireStale, history, adjustAllocation, setAllocation };
}
