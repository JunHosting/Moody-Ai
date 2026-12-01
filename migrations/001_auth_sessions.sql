-- Additive migration: does not alter or delete existing Moody users or conversations.
CREATE TABLE IF NOT EXISTS moody_auth_sessions (
  id                TEXT PRIMARY KEY,
  family_id         TEXT NOT NULL,
  user_id           INTEGER NOT NULL,
  token_hash        TEXT NOT NULL UNIQUE,
  expires_at        INTEGER NOT NULL,
  family_expires_at INTEGER NOT NULL,
  created_at        INTEGER NOT NULL,
  revoked_at        INTEGER,
  replaced_by       TEXT
);

CREATE INDEX IF NOT EXISTS idx_moody_auth_sessions_user
  ON moody_auth_sessions(user_id, expires_at);

CREATE INDEX IF NOT EXISTS idx_moody_auth_sessions_family
  ON moody_auth_sessions(family_id);
