# Spec 008: Super-admin moderation

**Status**: Implemented 2026-12-14 · **Owner decisions**: 2026-12-14 · **Constitution**: IV moderation exception (v1.5.0)

## Why
The super admin needs to keep the public record safe and accurate: monitor everything posted,
remove comments, replies and uploads that break the community guidelines, remove or correct
sessions, and undo a mistake. Nobody may edit what a neighbor wrote.

## Owner decisions
| Question | Decision |
|---|---|
| What does removing do? | Hide, restorable. Uploaded files (voice-note audio) are erased for real. |
| What do neighbors see? | A short notice: "Removed by the committee for breaking the community guidelines." |
| Session edits | Overwrite; the edit is logged but earlier values are not kept. |

## Requirements
- **FR-801** Only an active super admin may list moderation items, remove, restore, edit sessions or read the moderation log. Others get 401 or 403.
- **FR-802** Removal requires a reason (1 to 300 characters). Kinds: session, entry, reply, material.
- **FR-803** A removed entry or reply appears in every public read with the notice as its text, "Committee" as its name, no neighborhood, tags, location or media, and `removed: true`.
- **FR-804** A removed session disappears from public lists and lookups, with its entries, replies and materials. A removed material disappears.
- **FR-805** No new entry or material can be added to a removed session, and no reply to a removed entry.
- **FR-806** Removing an entry erases its voice-note audio (size 0) and unlinks it. The recording URL then answers 404. Restore brings back the text only.
- **FR-807** Restore reverses a removal. Removing twice, or restoring something not removed, answers 409.
- **FR-808** A session edit validates like creation (title required, dates, both map coordinates in range) and logs which fields changed. Unknown fields are refused.
- **FR-809** Every removal, restore and edit is written to `moderation_actions` (kept permanently) and to the security log as `moderate`.
- **FR-810** The original text of removed content is visible only through `GET /moderation/items`.
- **FR-811** The Administration dialog has a Moderation tab with kind, status and text filters; Remove (with a reason and an optional note), Restore and Edit session actions; and the moderation log. Everything from the server is shown as text.

## Design
- Migration `0009_moderation.sql`: `removed_at` on sessions, entries, replies and materials, plus the `moderation_actions` table.
- Repository: public selects apply the notice in SQL, so no public path can leak the original. `moderationRepo` changes the content and writes its log line in one transaction.
- Service: `ModerationService` (super-admin check, reason, session patch validation).
- API: see `docs/api/versioning.md` (v2, additive).
- UI: `prototype/midwood.js` `renderModeration` and `createSessionDialog(existing)`. The compiled Assembly page needs no change: it shows the notice as the entry text.

## Tests
- `backend/internal/service/moderation_test.go`
- `frontend/tests/security/moderation.spec.ts` (API end to end on the local stack, plus the Administration UI)
