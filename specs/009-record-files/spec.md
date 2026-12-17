# Spec 009: Records page and session files

**Status**: Implemented and deployed 2026-12-16 · **Owner decision**: 2026-12-16 · **Constitution**: IV (v1.6.0)

## Why
Uploads kept the file in the uploader's browser and sent only its details to the server. With storage
declined or unanswered the upload failed with "Browser storage may be full", and even a successful upload could
not be opened by anyone else. The Records page was also a framed second site with its own header and scrollbar.

## Owner decisions
| Question | Decision |
|---|---|
| Where are files kept? | On the server, with the session record. |
| Who may upload? | Signed-in board members only. Everyone can open them. |
| How does the page look? | Part of the site, not a website inside a website. |

## Requirements
- **FR-901** Only a board member who can create sessions may upload. Others get 401 or 403.
- **FR-902** Accepted: PDF, JPG, PNG, WebP, PPT(X), DOC(X), XLS(X), TXT, CSV and ZIP, up to 25 MB each, 5 GB in all. The content must match the file name's extension; the server sets the media type.
- **FR-903** Exif and XMP data, including the location, is removed from JPEG files before they are stored. Orientation is kept.
- **FR-904** `GET /materials/{materialId}/file` serves the file to everyone. Images may be shown inline; everything else, and `?download=1`, is an attachment.
- **FR-905** A removed file, or a file of a removed session, answers 404. The bytes are kept so that Restore brings the file back.
- **FR-906** Uploads and sign-in work whatever the visitor chose under Cookies & storage.
- **FR-907** The Records page shows materials, voices with filters, and session notes, without a frame. It redraws only when something changed and never during playback.
- **FR-908** The upload dialog takes up to 10 files, names the reason for each refused file, and keeps files that failed so they can be retried.
- **FR-909** Each upload is written to the security log as `material_upload`.

## Later decision
- 2026-12-16: file cards have no Download link. Pictures open larger on the page; documents have an Open link.
- 2026-12-16: "Download this record" is removed from the Records page.

## Tests
`frontend/tests/security/records.spec.ts`, `backend/internal/service/material_files_test.go`.
