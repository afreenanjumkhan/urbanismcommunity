-- People ask for board access; the super admin accepts or declines. A request carries the
-- password hash its author chose, so acceptance switches the account on with no extra code.
CREATE TABLE IF NOT EXISTS access_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ,
  decided_by TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS access_requests_pending ON access_requests(status, requested_at);
CREATE INDEX IF NOT EXISTS access_requests_email ON access_requests(email);
