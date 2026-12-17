# CLAUDE.md — Field Notes (AIA Brooklyn Urbanism)

Standing brief for any Claude Code session. Read this, then `handoff.md`
(latest checkpoint), then `.specify/memory/constitution.md`.

## What this is
Community feedback platform: neighbors log field notes on urbanism sessions,
catch up on missed ones, reply, vote, share materials. Record feeds future
placemaking work. Owner: AIA Brooklyn Urbanism Committee.
Production target: https://aiabrooklynurbanism.com

## Hard rules (see constitution)
1. UI = `prototype/index.html`, served verbatim from `frontend/public/legacy/`. Revise the prototype first; regenerate assets with `node frontend/scripts/sync-prototype.mjs`, never hand-edit the served bundle.
2. Backend layering: controller → service → repository; `domain` shared; SQL only in repository.
3. Frontend and backend are separate deployables (Vercel / Railway). Talk only via `/api/v2` (`/api/v1` is deprecated until 2027-03-11).
4. Append-only record; seed rows carry `sample: true`.
5. Log a checkpoint in `handoff.md` at the end of every session.
6. Single-user workflow: commit and push directly to `main`; use separate branches or PRs only when the owner explicitly requests them.
7. Session creation requires board authorization. See spec 002 and README for JWT setup, super-admin activation, storage consent, and the Google sign-in backlog.
8. Push only to https://github.com/afreenanjumkhan/urbanismcommunity.git. Commit as Afreen Anjum Khan <348994020+afreenanjumkhan@users.noreply.github.com>. Never add AI co-author or "generated with" lines.

## Layout
```
prototype/index.html      reference UI (immutable)
frontend/                 Vite shell + sync adapter (TypeScript)
frontend/public/media/    ALL static media (sessions/<CODE>, journal/<id>, gallery/) → /media/<path>
backend/                  Go API (chi, pgx, Postgres)
specs/001-field-notes-platform/{spec,plan,tasks}.md
.specify/                 spec-kit memory/templates/scripts
.claude/skills/speckit-* spec-kit slash skills (/speckit-specify, -plan, -tasks, -implement)
handoff.md                session checkpoint log
```

## Run locally
```
# db: Postgres.app on 5432 (or: docker compose up -d db)
createdb urbanism            # once
# backend
cd backend && cp .env.example .env   # set DATABASE_URL
go run ./cmd/server          # :8080, migrates + seeds on boot
# frontend
cd frontend && cp .env.example .env && npm install && npm run dev   # :5173
```

## Verify before push
`cd backend && go build ./... && go vet ./... && go test ./...`
`cd frontend && npm run build`

## API (v2 current, v1 deprecated until 2027-03-11)
Conventions, versioning policy and the full route table: `docs/api/versioning.md`.

Breaking changes need a new `/api/vN`. Deploy the API before the website.

Core v2 routes:
- `GET /snapshot`
- `GET /sessions?code=`
- `GET|POST /sessions/{sessionId}/entries`
- `GET|POST /sessions/{sessionId}/materials` (POST: board, multipart) and `GET /materials/{materialId}/file` (spec 009)
- `GET|POST /entries/{entryId}/replies`
- `PUT|DELETE /entries/{entryId}/likes/me`
- `PUT /sessions/{sessionId}/votes/me`
- `POST /auth/tokens`
- `GET /members`, which uses opaque ids and never emails in paths
- Moderation (super admin, spec 008): `PATCH /sessions/{sessionId}`, `GET /moderation/items`, `POST /moderation/removals`, `POST /moderation/restorations` and `GET /moderation/actions`

Header `X-Client-Id` (8–64 `[A-Za-z0-9_-]`) scopes votes and likes.

## Security (spec 007)
Before any push, run `cd frontend && npm run security:gate`. It needs the local API and preview running (see `playwright.config.ts`).

CI repeats the gate in `.github/workflows/security.yml`.

Playwright MCP is configured in `.mcp.json` for driving the same flows interactively.

Never run the write tests against production.

Security docs live in `docs/security/`: `runbook.md`, `secrets-inventory.md`, `validation-catalogue.md` and `evidence.md`. The website enforces its CSP (constitution VII). Verify a CSP change locally with a static server that applies `frontend/vercel.json` headers before deploying.

Phase D adds board-account hardening: versioned password hashes, a password policy, token ids with server-side sign-out, an 8-hour cap and a 30-minute idle sign-out. It also adds security events (`GET /api/v2/security-events`, super admin) and anonymous visit sessions. Telemetry lives in `security_events`, `visit_sessions`, `revoked_tokens` and `net_salt` (migration 0007), is kept 90 days, and never holds an IP address.

The auth tests need the local API started with `AUTH_JWT_SECRET`, `AUTH_BOOTSTRAP_TOKEN` (= `SECURITY_TEST_BOOTSTRAP`), `PASSWORD_BREACH_CHECK=off` and `TRUSTED_PROXY_HEADER=X-Forwarded-For`, plus `SECURITY_TEST_ADMIN_EMAIL`. CI sets all of these.

## Deploy
- Railway: service from `backend/` (Dockerfile). Env: `DATABASE_URL`, `APP_ENV=production`,
  `ALLOWED_ORIGINS=https://aiabrooklynurbanism.com,https://www.aiabrooklynurbanism.com`.
- Vercel: project `urbanism`, root dir `frontend/`, Vite, domain aiabrooklynurbanism.com (www canonical). Env: `VITE_API_URL=https://urbanism-production.up.railway.app`. Deploy with `vercel --prod` from repo root.
- Railway: project `vigilant-amazement`, service `urbanism`, public https://urbanism-production.up.railway.app. Variable change = auto redeploy.

## Session history
See `handoff.md`. Session 1 (2026-11-11): project bootstrapped end-to-end.
