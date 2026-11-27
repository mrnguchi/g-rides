BEGIN;
-- Shared counters survive API restarts and work across multiple API processes.
CREATE TABLE auth_rate_limits (
    key_hash TEXT PRIMARY KEY,
    window_started_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT auth_rate_limits_attempts CHECK (attempts > 0),
    CONSTRAINT auth_rate_limits_hash CHECK (key_hash ~ '^[0-9a-f]{64}$')
);
CREATE INDEX auth_rate_limits_expiry_idx ON auth_rate_limits (expires_at);
COMMIT;
