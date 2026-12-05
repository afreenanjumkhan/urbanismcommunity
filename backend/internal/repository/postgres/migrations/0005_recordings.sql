-- Spec 006: voice-note recordings are kept with the assembly record so they can be replayed.
-- Audio bytes live in Postgres (small, capped files); entries point at them by media_id.
CREATE TABLE IF NOT EXISTS recordings (
  id         TEXT PRIMARY KEY,
  client_id  TEXT NOT NULL,
  mime_type  TEXT NOT NULL,
  size       INTEGER NOT NULL,
  data       BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recordings_client_created ON recordings (client_id, created_at);
ALTER TABLE entries ADD COLUMN IF NOT EXISTS media_id TEXT REFERENCES recordings(id);
-- Length of a voice note in seconds, as the recorder measured it.
ALTER TABLE entries ADD COLUMN IF NOT EXISTS duration INTEGER NOT NULL DEFAULT 0;
