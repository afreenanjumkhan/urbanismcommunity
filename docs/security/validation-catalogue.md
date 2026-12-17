# Validation catalogue (spec 007 FR-016)

## Rules every text field follows
Validation happens on the server in `backend/internal/service`. Every text field is:
- made valid UTF-8;
- stripped of control characters, except newline and tab;
- trimmed;
- cut to its limit on a character boundary.

Further rules:
- Unknown JSON fields are rejected with 400.
- Bodies are capped at 1 MB, except recordings.
- Path ids must match `^[A-Za-z0-9_-]{1,64}$`.

## Field limits

| Resource | Field | Rule |
|---|---|---|
| Session | title, place, neighborhood, poll | ≤ 120 |
| Session | desc | ≤ 4000 |
| Session | tags | ≤ 8 × 40 |
| Session | notes | ≤ 12 × 4000 |
| Session | options | ≤ 6 × 80 |
| Session | art | ≤ 32 |
| Session | mapLatitude, mapLongitude | Numbers within map bounds |
| Session | create | Board members only |
| Entry | text | Required, ≤ 4000 |
| Entry | type | `text`, `voice` or `photo` |
| Entry | name, hood | ≤ 80 (name defaults to "Anonymous neighbor") |
| Entry | location | ≤ 120 |
| Entry | tags | ≤ 8 × 40 |
| Entry | duration | 0–600 s, voice only |
| Entry | mediaId | Only kept for voice, and only if that recording exists |
| Entry | body sessionId | Must match the URL |
| Reply | text | ≤ 4000 |
| Reply | name | ≤ 80 |
| Reply | body entryId | Must match the URL |
| Material | title | Required, ≤ 120 |
| Material | category | panel, slides, handout, report or other |
| Material | file | ≤ 25 MB, not empty, 5 GB in all; allowed extension, and content that matches it |
| Material | size, media type | Set by the server from the file |
| Material | uploader | Board members only |
| Material | JPEG | Exif and XMP (with location) removed |
| Material | download | Images inline, everything else as an attachment |
| Material | description | ≤ 4000 |
| Material | creditedTo | ≤ 80 |
| Recording | file | ≤ 8 MB, audio magic bytes (WebM, Ogg, MP4, WAV, MP3) |
| Recording | daily limit | 12 per device |
| Recording | download | `Content-Disposition: inline` |
| Vote | option | Index within the session's options; one per device |
| Like | target | One per device per entry |
| Sign-in | email, password | Password ≤ 512 bytes; generic 401 |
| Activation | token | 32–256 characters |
| Activation | password | Policy: 12–128 characters, not common or patterned, not breached |
| Access request | email | Valid address, ≤ 254 |
| Access request | name | Required, ≤ 80 |
| Access request | note | ≤ 300 |
| Access request | password | Same policy as activation |
| Access request | answer | Always the same 202 |
| Access request | caps | 3 pending per address, 200 in all, 30-day expiry |
| CSP report | body | ≤ 8 KB; only directive, blocked origin and page path are kept |
| Header `X-Client-Id` | value | 8–64 characters `[A-Za-z0-9_-]`, otherwise ignored |
| Header `X-Request-Id` | value | 8–64 characters `[A-Za-z0-9-]`, otherwise replaced |

## Links
The server accepts no links or URLs. Journal posts are seeded from the repository, and materials reference uploaded media by id. FR-013 (`safeURL` on server links) therefore has nothing to check until a link field is added; any new link field must allow only `https:` and `mailto:`.
