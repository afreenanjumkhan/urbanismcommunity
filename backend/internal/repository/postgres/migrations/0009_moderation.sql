-- Spec 008: super-admin moderation (constitution IV, moderation exception, v1.5.0).
-- Content is hidden, never deleted: removed_at marks it and the public reads show a notice
-- or leave it out. Voice-note audio is erased on removal. Every action is logged for good.
ALTER TABLE sessions  ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;
ALTER TABLE entries   ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;
ALTER TABLE replies   ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS moderation_actions (
  id         BIGSERIAL PRIMARY KEY,
  at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor      TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('session','entry','reply','material')),
  target_id  TEXT NOT NULL,
  action     TEXT NOT NULL CHECK (action IN ('remove','restore','edit')),
  reason     TEXT NOT NULL DEFAULT '',
  detail     TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS moderation_actions_target ON moderation_actions (kind, target_id, at DESC);
CREATE INDEX IF NOT EXISTS moderation_actions_at ON moderation_actions (at DESC);
