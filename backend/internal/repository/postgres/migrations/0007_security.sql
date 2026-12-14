-- Spec 007 phase D: security telemetry. Operational data with 90-day retention, not the public record.
CREATE TABLE IF NOT EXISTS security_events (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('ok','denied','error')),
  request_id TEXT NOT NULL DEFAULT '',
  net_token TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS security_events_at ON security_events(at);
-- One row per network per day. net_token is a daily-rotating keyed hash of a truncated address.
CREATE TABLE IF NOT EXISTS visit_sessions (
  day DATE NOT NULL,
  net_token TEXT NOT NULL,
  first_seen TIMESTAMPTZ NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL,
  requests INTEGER NOT NULL DEFAULT 0,
  devices INTEGER NOT NULL DEFAULT 0,
  session_codes TEXT[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (day, net_token)
);
CREATE TABLE IF NOT EXISTS revoked_tokens (jti TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS net_salt (day DATE PRIMARY KEY, salt BYTEA NOT NULL);
