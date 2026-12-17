-- Spec 009: files uploaded to session records are kept with the record, so everyone can open
-- them. Moderation hides a material together with its file; restoring brings both back.
CREATE TABLE IF NOT EXISTS material_files (
  material_id TEXT PRIMARY KEY REFERENCES materials(id) ON DELETE CASCADE,
  size        INTEGER NOT NULL CHECK (size > 0),
  data        BYTEA NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
