# Field Notes (AIA Brooklyn Urbanism) Constitution

The city is a collective work. This platform records what neighbors say about
their streets, in the moment they say it, so that the record can inform
community-driven placemaking and urban development.

## Core Principles

### I. The Prototype Is the UI (NON-NEGOTIABLE)
`prototype/index.html` is the visual and interaction contract. The shipped UI
MUST be pixel- and behavior-identical to it. The bundle (`frontend/public/legacy/app.js`)
and stylesheet (`frontend/public/legacy/app.css`) are served verbatim and MUST
NOT be edited directly. Owner-requested UI revisions change the canonical
prototype first; regenerate served assets with `frontend/scripts/sync-prototype.mjs`
and verify exact parity. Readable enhancement sources live in `prototype/`.
Integration happens around the bundle (boot adapter, storage hooks).

### II. Three-Tier Backend, Strict Layering
Go backend layers: `controller/http` (transport) → `service` (business rules)
→ `repository` (persistence) with `domain` as the shared contract and
`middleware` for cross-cutting concerns. Dependencies point inward only:
controller imports service and domain; service imports domain; repository
imports domain. No SQL outside `repository`; no HTTP types outside `controller`
and `middleware`. Business rules (validation, limits, defaults) live in
`service` and are unit-testable without a database.

### III. UI Is a Separate Deployable
Frontend (`frontend/`, Vercel) and backend (`backend/`, Railway) are separate
entities with separate builds, environments, and release cadences. They
communicate only over the versioned JSON API (`/api/v1`). The frontend MUST
degrade to local-only (the prototype's behavior) when the API is unreachable.

### IV. The Record Is Append-Only and Honest
Feedback is a historical record. Sessions, entries, and replies are appended,
never silently edited or deleted by the system.

**Author edits (v1.3.0).** An anonymous contributor MAY edit the text of their own
comments on an Assembly page ("Add your voice"). An edit is never silent:
- **Ownership.** Only the anonymous session that created a comment may edit it.
  That session is identified by the device's anonymous client id. Without
  persistence consent, the id lasts only for the visit, and so does the ability to edit.
  No one else may edit another person's comment, whether another visitor, a board
  member or the system.
- **History kept.** Every edit is stored as a new revision. Earlier versions are
  retained in the record and exports, never overwritten or erased.
- **Visible.** An edited comment shows an "Edited" mark with the time of the last edit.
- **Same rules as a new comment.** Edits pass the same validation, rate limits
  and security checks as new comments.
- **What stays fixed.** Recorded audio, authorship, the time of the original
  comment, and its backing (likes) are not changed by an edit.

**Moderation (v1.5.0, spec 008).** The super admin MAY remove content that breaks
the community guidelines (hateful, harassing or threatening; spam; personal
information; unsafe, illegal or explicit; off-topic or duplicate). Removal is never silent:
- **Hidden, not deleted.** A removed session, entry, reply or material is hidden from every
  public read (site, API, snapshot, research export). The original stays in the database,
  visible only to the super admin, and can be restored.
- **Honest placeholder.** A removed entry or reply keeps its place and time and shows
  "Removed by the committee for breaking the community guidelines." Removed sessions and
  materials are left out. Replies to a removed entry stay readable; nothing new can be added
  under removed content.
- **Files are erased.** Voice-note audio of a removed entry is erased for good and does not
  come back on restore. Session files (v1.6.0) are hidden with their record and come back on restore.
- **Logged for good.** Every removal (with a required reason), restoration and session edit is
  written to a permanent moderation log (who, when, what, why) and to the security log.
- **Sessions may be edited.** The super admin may overwrite a session's title, date, place,
  neighborhood, purpose and map pin. Edits are logged; earlier values are not kept (owner
  decision, 2026-12-14).
- **Nobody edits a neighbor's words.** Moderation can hide a comment or reply, never change it.
  Only its author may edit it (v1.3.0).

Seed content is flagged
`sample: true` and stays distinguishable from real contributions. Personal
slices (bookmarks, attending, notebook) remain on-device; shared slices
(sessions, entries, replies, votes, appreciation, session materials and
their files) are persisted server-side. Only board members upload session
files; everyone can open them. Location data is removed from JPEG photos (v1.6.0, spec 009).

### V. Anonymous by Default, Minimal Data
Public reading and contributions remain anonymous by default. Board accounts
use email, password hashes, and short-lived JWTs; only admitted board
members and the designated super admin can create sessions. The super admin
controls board admission and revocation. Account actions have an audit trail.
Optional device persistence requires explicit, reversible consent. No analytics
or advertising trackers are introduced. Anonymous client ids scope votes and
appreciation; without persistence consent they last only for the current visit.
Store only data required for these functions; never log passwords or tokens.
People may request board access; only the super admin accepts or declines, and
request emails are treated as unconfirmed until she checks with the person.
Security telemetry (security events, anonymous visit sessions) is operational,
not the public record: it never stores an IP address (only a daily-rotating
keyed hash of a truncated address), never stores a full user agent, and is
deleted after 90 days.

### VII. Security Baseline (spec 007)
- Every response carries the security headers. The website enforces its Content
  Security Policy, with no inline scripts and no `unsafe-eval`. Browsers reach
  the site over HTTPS only (HSTS).
- SQL is parameterised; no query is built from input. The server makes no
  outbound request on a caller's behalf (allowed hosts are listed in
  `internal/ssrf_guard_test.go`). Every input is validated on the server.
- State-changing requests from foreign origins are refused, and requests are
  rate-limited per device and per network.
- Board passwords meet the password policy and are stored as versioned PBKDF2
  hashes. Board tokens are short-lived, can be revoked, and are kept in memory
  only.
- User-typed text reaches the page only escaped or as `textContent`; the HTML
  sink ratchet may only go down.
- The security gate (`npm run security:gate`, repeated in CI) MUST pass before
  push, and its write tests never run against production.

### VI. Spec-Driven, Session-Logged
Every feature starts in `specs/<n>-<slug>/spec.md`, then `plan.md`, then
`tasks.md` (spec-kit flow). `CLAUDE.md` is the standing brief for any agent
session; `handoff.md` is the running checkpoint log and MUST be appended at the
end of every working session.

## Technology Constraints

- Frontend: React (prototype bundle) under Vite + TypeScript; Node 24.
- Backend: Go ≥ 1.27, chi router, pgx/v5, PostgreSQL (Railway).
- Deploy: Vercel (frontend root `frontend/`, domain aiabrooklynurbanism.com), Railway (Dockerfile in `backend/`).
- Tooling: spec-kit (`specify`), rtk for token-efficient agent command output.
- API: JSON, versioned by path (`/api/v2` current; `/api/v1` deprecated until 2027-03-11), arrays never `null`, errors as `{"error": msg}`. Breaking changes need a new major version (see `docs/api/versioning.md`).

## Development Workflow

- Single-user workflow: work, commit, and push directly on `main` by default.
  Separate feature branches and pull requests are not required; create them
  only when the owner explicitly requests them. Retain spec references for features.
- `go build ./... && go vet ./... && go test ./...`, `npm run build` and the security gate (VII) MUST pass before push.
- Schema changes are new numbered files in `backend/internal/repository/postgres/migrations/`.
- Never commit `.env`; `.env.example` is the contract.

## Governance

This constitution supersedes ad-hoc practice. Amendments require a short
rationale appended to `handoff.md` and a version bump below. Reviews check
layering (II), prototype parity (I), the append-only rule (IV), and the security baseline (VII) first.

**Version**: 1.6.0 | **Ratified**: 2026-11-11 | **Last Amended**: 2026-12-16
