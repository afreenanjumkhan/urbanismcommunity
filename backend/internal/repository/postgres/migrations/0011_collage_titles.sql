-- One-time correction asked for by the owner (2026-12-16): the ten Midwood photographs filed
-- under their WhatsApp export names become Collage 01 to 10. The change is logged like any edit.
WITH names(id, n) AS (VALUES
  ('7337b745-27fc-486c-8561-cdb4f6a46d3c', '01'),
  ('efcb5dad-74ad-4eb0-bff0-71cdc0b02c21', '02'),
  ('1b2455ea-2367-4da0-90e0-3fabb9b0abbd', '03'),
  ('5b90c649-19d3-42d2-a14b-4e969bb7ccd2', '04'),
  ('d130ce18-4f73-4866-b19f-26d0b10b0b11', '05'),
  ('ab159d7a-4670-4757-9023-37c55c436778', '06'),
  ('8e17214d-56ac-4a4a-bf44-c0a380ec3525', '07'),
  ('0f1d3ff7-c352-490e-9e3a-fb8a597b93ec', '08'),
  ('90d00626-8922-4c28-8821-81b1cd02a632', '09'),
  ('0b449383-bffe-4fdb-8e6f-c2ada09bdb39', '10')
), renamed AS (
  UPDATE materials m SET title = 'Collage ' || names.n, file_name = 'Collage ' || names.n || '.jpeg'
  FROM names WHERE m.id = names.id AND m.title LIKE 'WhatsApp Image%'
  RETURNING m.id, m.title
)
INSERT INTO moderation_actions(actor, kind, target_id, action, detail)
SELECT 'site maintenance', 'material', id, 'edit', 'Renamed to ' || title || ' at the owner''s request' FROM renamed;
