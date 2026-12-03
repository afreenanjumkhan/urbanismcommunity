ALTER TABLE sessions ADD COLUMN map_latitude double precision, ADD COLUMN map_longitude double precision;
-- The Midwood reference folder gives field notes a stable session foreign key.
INSERT INTO sessions (id,code,title,date,end_date,place,neighborhood,description,art,tags,notes,poll,options,sample)
VALUES ('4a2f37de-746e-4730-a47f-21ae991f5f7e','FN4A2F37D','Midwood. Room to gather','2026-12-15','2026-12-15',
        'Venue to be announced','Midwood','Planned neighborhood mixer and public-space conversation, 6:30–8:30 pm ET.',
        'blocks','["Streets","Community"]','["Assembly 001 is planned for December 15, 2026."]',
        'What would you most like to explore together?','["Everyday public spaces","Housing and belonging","Climate and care"]',true)
ON CONFLICT DO NOTHING;
