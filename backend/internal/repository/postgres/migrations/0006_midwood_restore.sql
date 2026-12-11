-- Restores the Midwood Assembly 001 folder where it is missing (production lost it after 0003).
-- Idempotent: inserts nothing when a session with this id or code already exists.
INSERT INTO sessions (id,code,title,date,end_date,place,neighborhood,description,art,tags,notes,poll,options,sample)
SELECT '4a2f37de-746e-4730-a47f-21ae991f5f7e','FN4A2F37D','Midwood. Room to gather','2026-12-15','2026-12-15',
       'Cortelyou Brooklyn Public Library · 1305 Cortelyou Rd. at Argyle Rd., Brooklyn, NY 11226','Midwood',
       'Planned neighborhood mixer and public-space conversation, 6:00–7:45 pm ET.',
       'blocks','["Streets","Community"]','["Assembly 001 is planned for December 15, 2026."]',
       'What would you most like to explore together?','["Everyday public spaces","Housing and belonging","Climate and care"]',true
WHERE NOT EXISTS (SELECT 1 FROM sessions WHERE code = 'FN4A2F37D' OR id = '4a2f37de-746e-4730-a47f-21ae991f5f7e');
