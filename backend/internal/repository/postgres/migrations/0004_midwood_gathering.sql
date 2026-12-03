UPDATE sessions
SET place = 'Cortelyou Brooklyn Public Library · 1305 Cortelyou Rd. at Argyle Rd., Brooklyn, NY 11226',
    description = replace(description, '6:30–8:30 pm', '6:00–7:45 pm')
WHERE code = 'FN4A2F37D' AND date = '2026-12-15';
