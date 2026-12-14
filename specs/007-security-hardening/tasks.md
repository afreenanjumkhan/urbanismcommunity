---
description: "Task list for 007 Security Hardening"
---

# Tasks: Security Hardening (Full Stack and Database)

**Input**: `specs/007-security-hardening/` (spec.md, plan.md)

**Tests**: Required. FR-048 and FR-049 make the security tests part of the feature.

**Format**: `[ID] [P?] [Story] Description`.
- `[P]` means the task can run in parallel with others.
- The story tags US1 to US6 match the spec's user stories.

**Rules for every task**:
- Prototype first, then `node frontend/scripts/sync-prototype.mjs`.
- Respect the layering: controller → service → repository.
- Pass `go build/vet/test` and `npm run build`.
- Commit as Afreen Anjum Khan only, with no AI lines.
- Push and deploy only on the owner's "push".

## Phase 1: Setup, the security gate first (Phase A)

**Purpose**: put the safety net in place before changing anything users see.

- [x] T001 Add `@playwright/test` (dev) and `frontend/playwright.config.ts`. It should start `vite preview`, plus a local API built from `backend/` against a test database (PGlite or a Docker Postgres), with an HTML report to `frontend/playwright-report/`.
- [x] T002 [P] Add `.mcp.json` with the Playwright MCP server (`npx @playwright/mcp@latest`) so agents can drive the same flows. Document this in `CLAUDE.md`.
- [x] T003 [P] Add `frontend/package.json` script `security:gate`. It runs `npm run build`, `node scripts/check-html-sinks.mjs` (T030), backend `go vet` and `go test`, and `playwright test tests/security`.
- [x] T004 [P] Add `.github/workflows/security.yml`, running on push and PR to `main` plus weekly. It runs:
  - `go build`, `go vet`, `go test`;
  - `govulncheck ./...`;
  - `npm ci && npm audit --audit-level=high`;
  - gitleaks (full history);
  - a Trivy scan of `backend/Dockerfile` (high and critical fail the run);
  - the Playwright security suite.
  Pin actions by SHA.
- [x] T005 [P] Add `.github/dependabot.yml` covering gomod (`backend/`), npm (`frontend/`), docker and github-actions, weekly.
- [x] T006 (pre-commit script `scripts/pre-commit.sh`; `.gitleaks.toml` existed) [P] Add `.gitleaks.toml` (allow-list for test fixtures) and a local pre-commit hook script, `scripts/pre-commit.sh`, documented in the runbook.
- [x] T007 Create `docs/security/` with the following, linked from `CLAUDE.md`:
  - `runbook.md` (skeleton);
  - `secrets-inventory.md`: `DATABASE_URL`, `MIGRATE_DATABASE_URL`, `AUTH_JWT_SECRET`, `AUTH_BOOTSTRAP_TOKEN`, `ORIGIN_AUTH_SECRET`, backup key, log drain token. Names, store, owner and rotation only.
  - `validation-catalogue.md`;
  - `evidence.md`.
- [x] T008 (superseded: `site-headers.spec.ts` and `docs/security/evidence.md` record the baseline) Write a baseline Playwright test, `frontend/tests/security/baseline.spec.ts`, that records today's headers and site behaviour, so later phases show diffs.

**Checkpoint**: the gate runs locally and in CI, and fails on a planted fake secret and a planted vulnerable package (SC-008 partial).

## Phase 1b: API contract and versioning (US7), done 2026-12-11

- [x] T200 [US7] Write `docs/api/versioning.md`: the versioning policy, the URL conventions and the v2 reference table.
- [x] T201 [US7] `backend/internal/controller/http/v2.go`:
  - resource-oriented v2 routes;
  - path-id validation;
  - parent/body consistency;
  - negotiated export;
  - opaque member ids;
  - the `/api/versions` index.
- [x] T202 [US7] `middleware/versioning.go`: the `API-Version` header. v1 sends `Deprecation`, `Sunset` and a successor-version `Link`, then answers 410 Gone after 2027-03-11.
- [x] T203 [US7] Switch the website client (`frontend/src/api.ts`, `auth.ts`) to v2. Sign-out now calls `DELETE /auth/tokens/current`.
- [x] T204 [US7] Tests:
  - Go: `v2_test.go`;
  - Playwright: `api-versioning.spec.ts`.
- [ ] T205 [US7] Remove the v1 routes after the 2027-03-11 sunset.

## Phase 1c: Board access requests (US8), done 2026-12-14

- [x] T210 [US8] Migration `0008_access_requests.sql`; `postgres/access_requests.go` (caps, 30-day expiry, approve in one transaction, hash cleared after decision).
- [x] T211 [US8] `service/access_requests.go`: RequestAccess (FR-022 policy, neutral answer, super admin address never stored), PendingRequests, DecideRequest (super admin only). Unit tests.
- [x] T212 [US8] API v2: `POST|GET /members/requests`, `PATCH /members/requests/{requestId}`; auth rate-limit class; security events access_request, approve, decline.
- [x] T213 [US8] Prototype: request form and super-admin notice plus review dialog in the committee desk (`midwood.js`) and the board panel (`enhancements.js`), text-only rendering. Synced.
- [x] T214 [US8] `tests/security/access-requests.spec.ts` (API flow plus desk form with an XSS probe).
- [ ] T215 [US8] Optional email notice to the super admin (needs an email provider; owner chose in-panel only for now).

## Phase 2: Foundational (shared by every later story)

- [x] T010 `backend/internal/config/config.go`:
  - Add `TrustedProxyHeader`, `OriginAuthSecret`, `MigrateDatabaseURL` and `Production()`.
  - When `APP_ENV=production`, fail start-up if `ALLOWED_ORIGINS` is empty, contains `*`, or contains `http://` (FR-018).
  - Add unit tests.
- [x] T011 `backend/internal/middleware/client_ip.go` (R7): resolve the client IP from the configured trusted header only, with a `RemoteAddr` fallback, and put it in the context. Unit tests cover spoofed `X-Forwarded-For` chains.
- [x] T012 `backend/internal/service/anonymise.go` (FR-030, R8):
  - Truncate the IP (IPv4 /24, IPv6 /48).
  - Derive a token with HMAC-SHA256 under the daily salt, keeping 16 hex characters.
  - Keep the salt cache in memory, rotate it at UTC midnight, and destroy the old one.
  - Unit tests: same /24 → same token on the same day; a different day → a different token; the output never contains the IP.
- [x] T013 Migration `backend/internal/repository/postgres/migrations/0007_security.sql` (0006 became the Midwood restore) (plan data model). Add domain types to `domain/models.go` and repository interfaces to `domain/repository.go`.
- [x] T014 `backend/internal/repository/postgres/security_repo.go`: insert an event, list recent events, batch-upsert visit sessions, revoke and check a `jti`, get or rotate the salt, and prune old rows. Parameterised SQL only.
- [x] T015 `backend/internal/service/security_events.go`: `Record(ctx, Event)`.
  - Strips anything secret-looking.
  - Caps fields (device at most 40 characters, detail at most 200).
  - Also emits `slog` with `kind=security`.
  - Add a fake for service tests.
- [x] T016 Hourly retention job in `cmd/server/main.go` (FR-032): 90-day deletes, expired `revoked_tokens`, old salts.

**Checkpoint**: `go test ./...` is green and the migration applies on PGlite.

## Phase 3: US1. Contribute safely on a hostile network (P1), Phases B and C

**Independent test**: the header and TLS scans pass, and `tests/security/xss.spec.ts` and `headers.spec.ts` are green.

### Tests first

- [x] T020 [P] [US1] `frontend/tests/security/headers.spec.ts`. It covers:
  - HSTS, nosniff, Referrer-Policy, Permissions-Policy (microphone=self), COOP, X-Frame-Options and CSP (report-only or enforced) on `/`, `/board` and `/session-workspace.html`;
  - API responses carrying `default-src 'none'` CSP, nosniff and `no-store` on auth;
  - any `Set-Cookie` lacking `Secure; HttpOnly; SameSite`, which fails the test (FR-009).
- [x] T021 [P] [US1] `frontend/tests/security/xss.spec.ts`:
  - Submit 50+ payloads (`<script>`, `<img onerror>`, `javascript:` links, SVG, template-injection strings) as entry text, names, replies and material titles.
  - Visit the session page, room poll, projector board (`/board`), journal and the CSV and JSON export.
  - Assert no dialog or console marker fires and the text renders literally (SC-003).
- [ ] T022 [P] [US1] `frontend/tests/security/framing.spec.ts`: a foreign page iframes the site; assert it is blocked. Also inject an inline script via the console and assert a CSP violation report is produced.

### Implementation

- [x] T023 [US1] `backend/internal/middleware/security_headers.go`:
  - Send the headers per the plan contract, with HSTS only in production.
  - Strip any `Server` banner.
  - For recordings, set `Cross-Origin-Resource-Policy: cross-origin` and `Content-Disposition: inline; filename="voice-note"`.
  - Wire it first in `router.go`.
- [x] T024 [US1] `frontend/vercel.json`: add a `headers` block for `/(.*)` with:
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`;
  - nosniff, Referrer-Policy, Permissions-Policy (`microphone=(self), camera=(), geolocation=(), payment=(), usb=()`), COOP and `X-Frame-Options: DENY`;
  - `Content-Security-Policy-Report-Only` per R2;
  - `Reporting-Endpoints`.
  Keep the existing cache rules.
- [x] T025 [US1] `backend/internal/controller/http/csp.go`: `POST /api/v1/csp-report`. Body at most 8 KB, rate-limited (T061), records a `csp_violation` security event with only the directive, blocked origin and page path. Returns 204.
- [ ] T026 [US1] Confirm the HTTP → HTTPS redirect and TLS floor:
  - Vercel: automatic, verified by test.
  - Railway/Cloudflare: covered in T090.
  - Record SSL Labs and securityheaders.com results in `docs/security/evidence.md`.
- [ ] T027 [US1] Check that board tokens stay memory-only (FR-010): grep the CI test for `localStorage.setItem` with token values. The current `frontend/src/auth.ts` already complies; add a regression test.

**Checkpoint**: deploy Phase B with CSP **report-only**, collect reports for at least one live session or 7 days (FR-005), then continue.

## Phase 4: US3. The record cannot be forged or flooded (P1), Phase C

**Independent test**: `sql-injection.spec.ts`, `idor.spec.ts`, `cors-csrf.spec.ts`, `ratelimit.spec.ts` and `upload.spec.ts` are green, and the Go SQL guard is green.

### Tests first

- [x] T030 (ratchet with reviewed baseline `frontend/scripts/html-sinks-baseline.json`, in the gate and CI) [P] [US3] `frontend/scripts/check-html-sinks.mjs` (R4): fail on an `innerHTML`/`insertAdjacentHTML`/`outerHTML` template that interpolates a value not wrapped in `esc(` or `safeURL(`, unless it is on the static allow-list. Run it on `prototype/*.js` and `frontend/src`.
- [x] T031 [P] [US3] `backend/internal/repository/postgres/sql_guard_test.go` (R6): an AST scan that fails on string-built SQL passed to pgx calls. Also add `gosec -include=G201,G202` to CI.
- [x] T032 [P] [US3] `frontend/tests/security/sql-injection.spec.ts`: 30+ payloads into every API input (session code, entry fields, query `session=`, ids in paths, recording id). Assert 4xx or literal storage, and that row counts don't change beyond the intended insert (SC-004).
- [x] T033 [P] [US3] `frontend/tests/security/idor.spec.ts`:
  - Device A likes or votes, then device B tries to remove A's like, change A's vote, and read `/state` as A.
  - Expect only device-scoped effects.
  - Unauthenticated and board callers hitting super-admin routes get 401 or 403.
- [x] T034 [P] [US3] `frontend/tests/security/cors-csrf.spec.ts`:
  - From `https://evil.example` (route-intercepted page), fetch the API. The browser blocks reading the response.
  - A POST with a foreign `Origin` gets 403.
  - A preflight from an unlisted origin gets no `Access-Control-Allow-Origin`.
- [x] T035 [P] [US3] `frontend/tests/security/upload.spec.ts`:
  - HTML bytes sent with `Content-Type: audio/webm` are rejected.
  - A 9 MB body is rejected.
  - A valid recording plays back with `nosniff`.
- [x] T036 [P] [US3] `backend/internal/service/ssrf_test.go`: assert no service or controller package imports `net/http` client calls except the allow-listed breach-check host (T052). This guards FR-019.

### Implementation

- [x] T037 (all 13 flagged sinks reviewed: static copy, encoded links or pre-escaped markup; request and log UIs use textContent) [US3] `prototype/safe.js`: add `esc()` and `safeURL()`, loaded before `midwood.js`, `enhancements.js` and `storage-preferences.js`. Then do an escaping pass over every flagged sink in `prototype/*.js`. Sync, and run parity.
- [x] T038 (no inline handlers or inline scripts remain in served pages; the sync moves them into app.js) [US3] Replace the bundle's inline `onclick=` (6) and `onload=` (5) strings with delegated listeners via sync-script swaps in `frontend/scripts/sync-prototype.mjs`, using markers as in spec 006 (R3). Verify the projector, QR and audio still work.
- [x] T039 [US3] CSV export in `backend/internal/controller/http` (export): prefix cells that start with `= + - @ \t \r` with `'` (FR-011). Add a unit test.
- [x] T040 [US3] `backend/internal/middleware/origin_guard.go` (FR-014, R5):
  - 403 for state-changing methods when `Origin` is present and not allowed.
  - `Origin` is required on `/auth/*` POST.
  - Add unit tests and wire them in `router.go`.
- [ ] T041 [US3] Validation catalogue (FR-016): document each endpoint's fields, types, limits, enums and formats in `docs/security/validation-catalogue.md`. Close the gaps found in `backend/internal/service/service.go`:
  - id formats on path params;
  - `session` query format;
  - name, hood and location length caps;
  - tags count and length.
  Add table-driven tests.
- [x] T042 [US3] Recording magic-byte check in `service.RecordingService.Create` (FR-017): WebM/Matroska `1A45DFA3`, Ogg `OggS`, MP4 `ftyp` at offset 4, WAV `RIFF....WAVE`, MPEG `ID3`/`FFFx`. Add unit tests.
- [x] T043 (n/a: the API accepts no link fields; rule recorded in the validation catalogue) [US3] `safeURL` enforcement on server-provided links (journal, materials). Reject non-`https:`/`mailto:` in service validation (FR-013).
- [ ] T044 [US3] IDOR review (FR-034, FR-035):
  - Confirm likes and votes are keyed by the caller's device only.
  - Confirm `/state` returns `liked` and `votes` for the caller only.
  - Confirm public payloads exclude device ids and emails.
  - Confirm recording ids are 64-bit random (they are) and entry, reply and material ids are random.
  Fix any gaps and add contract tests.
- [x] T045 [US3] Production CORS check: `ALLOWED_ORIGINS` = `https://aiabrooklynurbanism.com,https://www.aiabrooklynurbanism.com` only. Add a start-up log line listing the origins.

**Checkpoint**: deploy Phase C; the CSP report-only run continues.

## Phase 5: US2. Board accounts stay in the right hands (P1), Phase D

**Independent test**: `auth.spec.ts` is green, and each auth action yields exactly one security event (SC-007).

### Tests first

- [x] T050 [P] [US2] `frontend/tests/security/auth.spec.ts`:
  - Wrong password and unknown email give the same message and similar timing.
  - The 11th attempt in a minute gets 429 while a second "IP" still signs in.
  - Tampered, expired and wrong-audience tokens give 401.
  - After logout the token gives 401.
  - After 30 minutes idle (clock mocked) the UI asks to sign in again.
  - Activation with an 11-character password, or with `password123456`, is refused with the plain messages.
- [x] T051 [P] [US2] Service unit tests in `backend/internal/service/auth_test.go`:
  - jti, iss and aud claims;
  - revocation list;
  - an 8-hour absolute limit;
  - the hash format with version, and rehash of the legacy format on login.

### Implementation

- [x] T052 [US2] `backend/internal/service/password_policy.go` (FR-022, R11):
  - 12–128 characters.
  - Embedded `commonpasswords.txt` (top 10k).
  - HIBP range query to the fixed host `api.pwnedpasswords.com` with a 2 s timeout. On failure, allow the password and record `detail:"breach check skipped"`.
- [x] T053 [US2] `backend/internal/service/auth.go` (FR-021, FR-024 to FR-026):
  - Versioned hash string and rehash on successful login.
  - Claims gain `jti`, `iss`, `aud` and `iat`; verification checks them.
  - Revocation check and an 8-hour absolute cap from `iat`.
  - Constant-time dummy hash for unknown accounts (exists; keep it).
- [x] T054 [US2] `POST /api/v1/auth/logout` in `controller/http/auth.go`. The frontend `auth.logout()` calls it, then clears memory.
- [x] T055 [US2] Frontend idle timeout in `frontend/src/auth.ts`: drop the token after 30 minutes without `authCall`, and show "Signed out after 30 minutes of inactivity" (FR-026).
- [x] T056 [US2] Record security events (FR-027) for:
  - login ok and failed;
  - logout;
  - invite, activate and revoke;
  - role change;
  - rate_limited (once per window per key).
  Use `security_events.Record` with the request id, net token (T012) and device family from a tiny UA classifier (no full UA stored). Keep `account_audit` writes for backward compatibility.
- [x] T057 [US2] (API `GET /api/v2/security-events`; security log in the committee desk and board panel, 2026-12-14) `GET /api/v1/admin/security-events` (super admin only), plus a simple list in the board admin panel of the prototype (prototype first, sync).
- [x] T058 (runbook note) [US2] **MFA: BLOCKED** (FR-033). Create a placeholder note in `docs/security/runbook.md`: "MFA starts after Google sign-in". No code.

## Phase 6: US4. Anonymous visits recorded as anonymous sessions (P2), Phase D

**Independent test**: `visits.spec.ts` shows two networks give two visit sessions and one network twice gives one. A DB-wide search finds no IP strings (SC-006).

- [ ] T060 [P] [US4] (Go tests done in `middleware/visit_test.go` and a manual DB check found no addresses; `visits.spec.ts` still open) `frontend/tests/security/visits.spec.ts` and Go tests in `middleware/visit_test.go`. Simulate IPs through the trusted header in test mode only.
- [x] T061 [US4] `backend/internal/middleware/ratelimit.go` (FR-037, R9). This replaces `authRateLimit`:
  - token buckets by class × device and class × net token;
  - LRU cap;
  - 429 with `Retry-After`;
  - a security event once per window.
  Classes: general, write, reaction, recording, auth, report.
- [x] T062 [US4] `backend/internal/middleware/visit.go` (FR-031): record into an in-memory map keyed by `(day, net token)`. Track counts, a device set (cap 200), and session codes from `?session=` or the entry body. Flush every 10 s via `security_repo` batch upsert, and flush on shutdown.
- [x] T063 [US4] (Done 2026-12-14 as super-admin-only `GET /api/v2/visit-summaries` shown in the security log, because the archive export is public.) Add an "Anonymous visits" summary (daily distinct visit sessions, devices) to the existing export, as aggregates only, for committee reporting.
- [x] T064 (`backend/cmd/checknoip`, in CI after the suite) [US4] `scripts/check-no-ip.sh`: grep a production-like DB dump, logs and exports for IPv4 and IPv6 patterns. It must find none. Run it in the gate against the test DB.

## Phase 7: US6. Data survives loss and theft (P3), Phase E

**Independent test**: a restore drill matches counts and checksums, and the backup file is unreadable without the key (SC-009).

- [ ] T070 **Deferred by owner decision 2026-12-14 (database roles); see `docs/security/runbook.md` → Owner decisions.** [US6] Migration `0007_roles.sql`, run by the migrator only. It:
  - creates `urbanism_app` with the grants from R12;
  - revokes UPDATE and DELETE on entries, replies, materials, recordings, sessions and security_events (FR-040);
  - revokes CREATE on schema public.
  Make it idempotent.
- [ ] T071 **Deferred by owner decision 2026-12-14 (migrator-only migrations); see `docs/security/runbook.md` → Owner decisions.** [US6] `cmd/server/main.go`: run migrations only with `MIGRATE_DATABASE_URL`. Otherwise skip them, and document the Railway pre-deploy command `server migrate`. Add a test that the app role can't `DROP TABLE` or `UPDATE entries`.
- [ ] T072 [US6] Require TLS on the database connection where it crosses a public network (`sslmode=require`). Record Railway's at-rest encryption evidence in `docs/security/evidence.md` (FR-039).
- [ ] T073 **Deferred by owner decision 2026-12-14 (off-site encrypted backups); see `docs/security/runbook.md` → Owner decisions.** [US6] `.github/workflows/backup.yml`: a nightly job runs `pg_dump -Fc` (read-only backup role), pipes it through `age -r $BACKUP_RECIPIENT`, and uploads to R2 or B2 with a write-only key. A failure triggers an alert. Set lifecycle rules: 30 daily and 12 monthly.
- [ ] T074 **Deferred by owner decision 2026-12-14 (pre-migration backup job); see `docs/security/runbook.md` → Owner decisions.** [US6] Run a pre-migration backup step before deploys that include a new migration file.
- [ ] T075 **Deferred by owner decision 2026-12-14 (restore drill); see `docs/security/runbook.md` → Owner decisions.** [US6] Restore drill script, `scripts/restore-drill.sh`: download the latest backup, decrypt it with the offline key, restore into scratch Postgres, compare row counts and recording SHA-256 sums against prod, then log the result in `handoff.md`. Run it once and record the result.

## Phase 8: US5. Ship only what passed (P2), Phases F and G

**Independent test**: plant each regression from SC-008 and confirm the gate fails. With a clean tree, the gate passes.

- [ ] T080 [US5] Regression self-test: `frontend/tests/security/gate-selftest.md` documents the five planted regressions and how to run each. Record the results in evidence.
- [ ] T081 **Deferred by owner decision 2026-12-14 (central log service); see `docs/security/runbook.md` → Owner decisions.** [US5] Central logging (FR-045):
  - Railway log drain and Vercel log drain go to the chosen service.
  - Verify `kind=security` lines and WAF events are searchable by request id.
  - 90-day retention.
- [ ] T082 **Deferred by owner decision 2026-12-14 (external alerts); see `docs/security/runbook.md` → Owner decisions.** [US5] Alerts (FR-046): failed-login spike, super-admin action, WAF spike, backup failure, certificate expiring within 14 days. Each is tested once by triggering it.
- [x] T083 (`docs/security/runbook.md`) [US5] Runbook (FR-050) covering:
  - secret rotation steps per secret;
  - incident checklist (contain, rotate, review logs, notify);
  - restore;
  - reading logs;
  - the gate and Playwright MCP usage.
  Link it from `CLAUDE.md`.

## Phase 9: Edge, WAF and DDoS (Phase F, supports US1 and US3)

- [ ] T090 **Deferred by owner decision 2026-12-14 (Cloudflare API domain); see `docs/security/runbook.md` → Owner decisions.** Create `api.aiabrooklynurbanism.com` → Railway custom domain, proxied by Cloudflare. Settings:
  - minimum TLS 1.2, TLS 1.3 on, Always Use HTTPS, HSTS;
  - managed WAF rules;
  - rate rules at 2× the FR-037 limits, allowing 150 devices per IP on `/api/v1/*`.
  Update `VITE_API_URL`, the CSP `connect-src`/`media-src` and `ALLOWED_ORIGINS`.
- [ ] T091 **Deferred by owner decision 2026-12-14 (origin lock); see `docs/security/runbook.md` → Owner decisions.** Origin lock: Cloudflare adds `X-Origin-Auth: <secret>`, and the API middleware returns 403 without it in production. `/healthz` is exempt.
- [x] T092 (Documented: Attack Challenge Mode in the runbook; platform DDoS mitigation is on by default) Vercel Firewall: enable the managed ruleset and document Attack Challenge Mode for emergencies.
- [ ] T093 Live-session load rehearsal: 150 simulated devices from one IP, plus one flooding device (SC-005). Verify the room isn't throttled and the flooder is.

## Phase 10: Polish and enforce (Phase G)

- [x] T100 (enforced 2026-12-14 after report review; `font-src data:` added; verified locally with production headers) Review CSP reports. Fix the remaining violations, then switch `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in `frontend/vercel.json`. Re-run the full gate and a live-session rehearsal (SC-010).
- [ ] T101 Submit `aiabrooklynurbanism.com` to hstspreload.org after confirming every subdomain is HTTPS-only.
- [x] T102 (constitution v1.4.0, principle VII) Constitution v1.4.0: add a "Security baseline" section (FR-030, FR-040, FR-041, FR-048 as standing rules). Log the rationale in `handoff.md`.
- [ ] T103 Re-run SSL Labs and securityheaders.com and record them in evidence (SC-001, SC-002).
- [ ] T104 Update `specs/007-security-hardening/spec.md` status and append a checkpoint to `handoff.md`.

## Dependencies and order

- Phase 1 (gate) → Phase 2 (foundation) → Phase 3 (headers, CSP report-only) → Phase 4 (app hardening) → Phase 5/6 (identity and telemetry; can run in parallel after Phase 2) → Phase 7 (data) → Phase 8/9 (logs, edge) → Phase 10 (enforce).
- The CSP enforcement (T100) waits for at least one live session of clean reports.
- T090 and T073 need the owner's account decisions: the API domain and edge provider, and the backup store.
- MFA (T058/FR-033) is blocked on Google sign-in.

## MVP

Phases 1 to 4 (gate, headers, CSP report-only, app hardening) deliver most of the risk reduction with no ops changes, and can ship this week.
