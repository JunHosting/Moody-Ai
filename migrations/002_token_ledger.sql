-- Additive migration: token ledger. Does not alter or delete existing tables.
CREATE TABLE IF NOT EXISTS moody_token_accounts (
  user_id     INTEGER PRIMARY KEY,
  allocation  INTEGER NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
  );

CREATE TABLE IF NOT EXISTS moody_token_reservations (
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
  );

CREATE INDEX IF NOT EXISTS idx_token_res_user_state ON moody_token_reservations(user_id, state);

CREATE TABLE IF NOT EXISTS moody_token_usage (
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
  );

CREATE INDEX IF NOT EXISTS idx_token_usage_user_time ON moody_token_usage(user_id, created_at);

CREATE TABLE IF NOT EXISTS moody_token_adjustments (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  admin_id   INTEGER,
  delta      INTEGER NOT NULL,
  reason     TEXT,
  created_at INTEGER NOT NULL
  );
