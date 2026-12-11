# Feature Specification: Security Hardening (Full Stack and Database)

**Feature Branch**: `main` (single-user workflow; see constitution)

**Created**: 2026-12-11

**Status**: In progress (phases A–C and US7 implemented 2026-12-11)

**Input**: User description: "Set of rules for security enhancement of this website for full stack and database. Network & Browser: HTTPS and TLS 1.2+, HSTS, CSP, secure HTTP headers, secure cookies. Application security: XSS prevention, CSRF protection, SQL injection protection and prevention, server-side input validation, CORS allow list, SSRF prevention. Authentication: secure password hashing, tracking of accounts via anonymous IP for log, MFA for sensitive accounts (HOLD until Google authentication is set up), session validation, treat each session coming from a unique IP as an anonymous session to be recorded. API & Database: IDOR prevention, parameterized queries, API rate limiting, database least privilege, encryption at rest. Infrastructure: secrets management, dependency vulnerability scanning, WAF and DDoS protection, centralized security logging, encrypted backups, security testing before deployment, Playwright (MCP) for testing the build going forward."

## Context

Field Notes is a public, anonymous-by-default record of what neighbors say at AIA Brooklyn Urbanism sessions. Live session nights put a QR code on a projector, so a crowd of phones arrives at once.

The protected assets are:
- the integrity of the public record, including voice recordings;
- the small set of board accounts that can create sessions;
- the privacy of anonymous contributors.

This spec turns the owner's six security rule groups into testable requirements. Task 1 is the rule that this work is planned and elaborated through spec-kit.

### Current baseline (audited 2026-12-11)

| Area | Already in place | Gap |
|---|---|---|
| Transport | Vercel and Railway serve HTTPS | TLS floor and HSTS (with preload) not declared or verified; no HSTS on the API |
| Browser headers | Cache headers only | No CSP, frame, referrer, permissions, nosniff (site), or cross-origin isolation headers |
| Cookies | Login token is held in memory and sent as a bearer header; no cookies are used | A rule is needed so any future cookie is secure by default |
| XSS | The React bundle escapes by default | About 26 raw-HTML insertion points in prototype scripts need an escaping audit; CSP is missing as a second layer |
| CSRF | Bearer header, no cookies, `AllowCredentials:false` | Not written down or tested as a guarantee |
| SQL | All SQL sits in the repository layer and uses placeholders | No automated guard against string-built SQL |
| Input validation | Service-layer validation; unknown JSON fields rejected; 1 MB body cap | Validation rules are not catalogued per endpoint |
| CORS | Origin allow-list from configuration | Production list not verified; no test |
| SSRF | Server makes no outbound requests to user-supplied addresses | Must stay that way; no guard exists |
| Passwords | PBKDF2-SHA256, 600,000 rounds, salted, constant-time compare | No password-length or breached-password policy; no rehash path |
| Sessions | One-hour signed token; revoked on password change or deactivation | No idle timeout, no server-side revocation list, no audit of sign-ins |
| Rate limiting | Login and activation: 10 per minute per address | The address seen is the proxy's, so all users may share one bucket; no general API limit |
| Logging | Request log (method, path, status, time) | No security-event log, no IP anonymisation, no central collection |
| Database | Railway Postgres, single connection string | The app likely connects as an owner role; at-rest encryption and backup encryption unverified |
| Secrets | Environment variables; `.env` not committed | No rotation procedure; no secret scanning |
| Supply chain | Pinned module and package lock files | No automated vulnerability scanning |
| Edge | Vercel platform protection for the website | No WAF or DDoS layer in front of the API |
| Testing | Unit tests; ad-hoc Playwright scripts | No security test gate before deploy |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Neighbors contribute safely on a hostile network (Priority: P1)

A neighbor scans the QR code at the library on public Wi-Fi. They open the site, record a voice note and back other voices. Nobody on the network can read or alter what they send. A malicious page cannot frame the site, inject script, or make their browser act on the site without them knowing.

**Why this priority**: Every visitor depends on this. Without it, the public record and the projector board can be tampered with live in front of the room.

**Independent Test**: Run the site through an external TLS and header scanner and the pre-deploy browser security suite. Every transport and header check passes, and injected script never runs.

**Acceptance Scenarios**:

1. **Given** a visitor types the plain `http://` address, **When** the page loads, **Then** they are moved to the secure address before any content is served, and later visits never try the insecure address again.
2. **Given** a client offers only TLS 1.0 or 1.1, **When** it connects to the website or the API, **Then** the connection is refused.
3. **Given** a contribution whose text contains markup or script, **When** it is shown on the session page, the poll, and the projector board, **Then** it appears as literal text and no script runs.
4. **Given** another site embeds the Field Notes site in a frame, **When** the frame loads, **Then** the browser refuses to display it.
5. **Given** the page tries to load a script from an unapproved origin, **When** the browser evaluates the security policy, **Then** the script is blocked and the violation is reported.

---

### User Story 2 - Board accounts stay in the right hands (Priority: P1)

A board member signs in to create a session. A stolen password list from another site, guessing, or a copied token cannot take over the account. The super admin can see who signed in and from roughly where, without the system storing anyone's full IP address.

**Why this priority**: Board accounts are the only accounts that can change what the public sees. A takeover lets an attacker publish sessions under the AIA Brooklyn name.

**Independent Test**: Run the security suite's sign-in scenarios: wrong passwords, a burst of attempts, an expired or tampered token, and a revoked account. Then confirm each event appears once in the security log, with an anonymised address.

**Acceptance Scenarios**:

1. **Given** a board member sets a password, **When** it is stored, **Then** only a salted, slow, one-way hash is kept, and the hash parameters can be raised later without forcing a reset.
2. **Given** someone chooses a password shorter than 12 characters or one known from public breach lists, **When** they activate the account, **Then** the password is refused with a plain-language reason.
3. **Given** 10 failed sign-ins from one network address within a minute, **When** the 11th arrives, **Then** it is refused with a "try again" message. Other visitors keep signing in normally.
4. **Given** a token is expired, altered, or belongs to a deactivated account, **When** it is presented, **Then** the request is refused and nothing is changed.
5. **Given** any sign-in, failed sign-in, sign-out, invite, activation, password change, or revocation, **When** it happens, **Then** a security event is recorded with time, account, action, outcome, anonymised network address, and a coarse device description. It never contains a password or token.
6. **Given** Google sign-in is not yet live, **When** this feature ships, **Then** multi-factor sign-in is recorded as deferred (see FR-033), and no partial MFA is exposed.

---

### User Story 3 - The public record cannot be forged, scraped to death, or overwritten (Priority: P1)

Visitors can only add to the record through the intended actions. They cannot read or change data that isn't theirs by guessing identifiers. They cannot run arbitrary database commands, and a script cannot flood the session with fake voices or likes.

**Why this priority**: Constitution IV says the record is append-only and honest. Forged volume would corrupt the room poll and the documentation the committee publishes.

**Independent Test**: Run the security suite's API scenarios against a staging copy. These include SQL injection payloads on every input, identifier guessing, the request floods described in SC-005, and oversized or malformed bodies. The record is unchanged except for legitimate inserts, and the limits trigger as specified.

**Acceptance Scenarios**:

1. **Given** any input field or query parameter containing database syntax, **When** it is submitted, **Then** it is stored or rejected as plain data and never executed.
2. **Given** a visitor changes an identifier in a request to someone else's like, vote, or account, **When** the request is processed, **Then** it can only affect their own anonymous device scope or is refused.
3. **Given** one anonymous device or network address sends requests faster than the published limits, **When** the limit is exceeded, **Then** further requests are refused with a retry time until the window passes. A full room of distinct phones is not throttled.
4. **Given** a request names an internal or external address for the server to fetch, **When** it is processed, **Then** the server makes no outbound request on the user's behalf.
5. **Given** a browser on an origin not on the allow-list, **When** it calls the API, **Then** the browser blocks reading the response.

---

### User Story 4 - Anonymous visits are recorded as anonymous sessions (Priority: P2)

The committee wants to know how many distinct visitors took part, and wants to spot abuse, without identifying anyone. Each visit from a distinct network address becomes an anonymous visit session. The real address is reduced to a non-reversible, regularly rotated token before anything is written.

**Why this priority**: This supports abuse detection and attendance reporting. It must not weaken Constitution V (anonymous by default, minimal data, no trackers).

**Independent Test**: Visit from two networks and from one network twice. Two anonymous visit sessions are recorded, no stored value contains a full IP address, and tokens from yesterday cannot be linked to today's.

**Acceptance Scenarios**:

1. **Given** a first request from a network address in a day, **When** it reaches the API, **Then** an anonymous visit session is opened and keyed by a rotating, salted token of the truncated address.
2. **Given** more requests from the same address in the same period, **When** they arrive, **Then** they extend the same anonymous visit session rather than creating new ones.
3. **Given** the stored security and visit data, **When** it is inspected, **Then** no full IP address appears anywhere: not in the database, logs, backups, or exports.
4. **Given** the retention window has passed, **When** cleanup runs, **Then** visit sessions and their tokens are deleted.

---

### User Story 5 - The owner ships only what passed security checks (Priority: P2)

Before any deploy, the owner, or an agent working for them, runs one command or check. It builds the site, runs the security test suite in a real browser with Playwright, scans dependencies and secrets, and blocks the deploy on failure. Security events from both services are visible in one place.

**Why this priority**: The project deploys often and quickly. A gate prevents regressions in everything above.

**Independent Test**: Introduce a known-bad change, such as removing the security policy header, adding a vulnerable dependency, or committing a fake secret. The gate fails and names the cause. Revert the change, and the gate passes.

**Acceptance Scenarios**:

1. **Given** a change that weakens a security header, **When** the pre-deploy gate runs, **Then** it fails with the header name and expected value.
2. **Given** a dependency with a known high or critical vulnerability, **When** the scan runs, **Then** the gate fails and lists the package and fixed version.
3. **Given** a secret-looking value in a commit, **When** the secret scan runs, **Then** the gate fails before push.
4. **Given** the Playwright browser suite, **When** it runs against the built preview, **Then** it exercises XSS, framing, CSP, CORS, sign-in, rate-limit, and recording-upload scenarios and saves a report.
5. **Given** a production incident, **When** the owner opens the central security log, **Then** events from the website edge and the API appear in one timeline, correlated by request id.

---

### User Story 6 - Data survives loss and theft (Priority: P3)

If the database host fails, or someone obtains a disk or backup file, the record can be restored and the stolen copy is unreadable.

**Why this priority**: This is rare but catastrophic. The record, including voice recordings, is the project's main output.

**Independent Test**: Restore the latest encrypted backup into a scratch database and compare row counts and a recording checksum. Confirm the backup file cannot be read without the key.

**Acceptance Scenarios**:

1. **Given** the daily backup, **When** it is written, **Then** it is encrypted before leaving the database host and stored in a separate location.
2. **Given** a backup file without the key, **When** someone opens it, **Then** no record content is readable.
3. **Given** a restore drill, **When** it is performed quarterly, **Then** the restored data matches production counts and checksums, and the drill is logged in `handoff.md`.

### User Story 7 - The API is predictable and changes never break the site silently (Priority: P1)

The website and any future client talk to one API whose URLs follow a single convention:
- resources are nouns;
- each path position takes one kind of identifier;
- children are nested under their parent;
- no personal data appears in a path.

When the API must change in a way that would break a client, the change ships as a new major version. The old version keeps working, announces its retirement in standard headers, and is retired on a published date.

**Why this priority**: Predictable URLs make authorization checks uniform, and an IDOR hides more easily in irregular routes. Emails in paths leak into logs. A silent breaking change takes the live board down on a session night.

**Independent Test**: Run `api-versioning.spec.ts`. It checks:
- v2 resources and nesting;
- that a session is found by code only through a collection filter;
- that v1 sends deprecation headers;
- that the member routes refuse emails.

**Acceptance Scenarios**:

1. **Given** a client on the deprecated version, **When** it calls any endpoint before the sunset, **Then** it gets a normal answer plus `Deprecation`, `Sunset` and `Link: rel="successor-version"`. **After** the sunset it gets 410 Gone, naming the successor.
2. **Given** a request whose body names a different parent than its URL, **When** it is processed, **Then** it is refused with 400.
3. **Given** a malformed identifier in a path, **When** it is processed, **Then** it is refused with 400 before any lookup.

### Edge Cases

- **Proxy chains**: the API sits behind Railway's proxy, and possibly a WAF. The real client address must come only from the trusted proxy's header, never from a client-supplied one. Otherwise rate limits either lump everyone together or can be bypassed by spoofing.
- **A whole room on one Wi-Fi**: at a session, 50 to 150 phones may share one public address. Limits must be per device id first and per address second, with address limits generous enough for a full room (see FR-043).
- **Projector board in full screen**: CSP and framing rules must not break the map tiles, fonts, QR code, audio playback, or the microphone permission used by voice notes.
- **Old browsers without CSP or HSTS**: they still get server-side validation and output escaping. Headers are a second layer, not the only one.
- **Token theft via XSS**: tokens stay out of persistent browser storage so an injected script cannot steal a reusable credential after reload.
- **Clock skew**: token expiry tolerates a small skew (60 seconds) and no more.
- **Recording uploads**: these are large bodies with their own limit. They must still be rate-limited and type-checked, and must not bypass logging.
- **Breach-list lookup unavailable**: activation still enforces length and a local common-password list, and records that the online check was skipped.
- **Policy violation reports**: these must themselves be rate-limited and size-capped so they cannot be used to flood the logs.
- **Backups during a deploy**: backup and migration must not run at the same time in a way that produces an inconsistent snapshot.

## Requirements *(mandatory)*

### Functional Requirements

#### Task 2: Network and browser

- **FR-001**: The website and API MUST be reachable only over HTTPS. Plain HTTP requests MUST receive a permanent redirect to the HTTPS address before any content is served.
- **FR-002**: The website and API MUST refuse TLS versions below 1.2, offer TLS 1.3, and use only forward-secret cipher suites. Certificates MUST auto-renew, and expiry MUST be monitored with at least 14 days' warning.
- **FR-003**: Every response from the website and API MUST carry `Strict-Transport-Security` with a max-age of at least one year and `includeSubDomains`. The domain MUST be submitted for browser preload once all subdomains are confirmed HTTPS-only.
- **FR-004**: The website MUST send a Content Security Policy that:
  - by default allows only the site's own origin;
  - lists each external origin the site genuinely needs (the API, map tiles, fonts, the Google Maps link target);
  - forbids inline script unless it is hashed or nonce-bound;
  - forbids `eval`-style script, plugins (`object-src 'none'`), and changes to the base URL;
  - restricts form targets to the site's own origin;
  - forbids being framed (`frame-ancestors 'none'`);
  - upgrades insecure requests;
  - reports violations to a collection endpoint.
- **FR-005**: The policy MUST first ship in report-only mode for at least one live session or 7 days, whichever is longer. Once reported violations are resolved, it MUST switch to enforcing mode.
- **FR-006**: Responses MUST include:
  - `X-Content-Type-Options: nosniff`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - a `Permissions-Policy` that allows the microphone only for the site itself and denies camera, geolocation, payment, USB and similar;
  - `Cross-Origin-Opener-Policy: same-origin`;
  - `X-Frame-Options: DENY`, for older browsers.
- **FR-007**: API responses MUST additionally carry `Cache-Control: no-store` on any response containing account or personal data. They MUST carry a restrictive policy (`default-src 'none'; frame-ancestors 'none'`) so a direct visit to the API cannot run content.
- **FR-008**: Server and framework version banners MUST NOT be disclosed in response headers or error bodies.
- **FR-009**: Any cookie the system sets, now or in the future, MUST be `Secure` and `HttpOnly`, MUST set `SameSite=Lax` or stricter, MUST use the `__Host-` prefix where possible, and MUST have the narrowest path and shortest lifetime that works. The automated header test MUST fail on any cookie missing these flags.
- **FR-010**: Board credentials MUST NOT be written to persistent browser storage (localStorage, IndexedDB). They MUST live only in memory or in a cookie that meets FR-009.

#### Task 3: Application security

- **FR-011**: All user-supplied text MUST be output-encoded for its context (HTML text, attribute, URL) on every surface: session page, journal, room poll, projector board, exports and CSV. CSV exports MUST neutralise spreadsheet formula prefixes (`= + - @`).
- **FR-012**: Every place that inserts raw HTML in the shipped UI MUST be inventoried. Each MUST either use only trusted, static strings or pass dynamic values through one shared escaping function. An automated check MUST fail if a new raw-HTML insertion bypasses it.
- **FR-013**: User-supplied URLs MUST be limited to `https:` (and `mailto:` where intended) before they are rendered as links. `javascript:`, `data:` and other schemes MUST be rejected.
- **FR-014**: The system MUST prevent cross-site request forgery for every state-changing request:
  - Credentials MUST be sent only in an explicit header, never in ambient cookies. If cookies are introduced, `SameSite` and an anti-forgery token are required.
  - Cross-origin credentialed requests MUST stay disabled.
  - State-changing requests MUST be refused when their `Origin` header is present and not on the allow-list.
- **FR-015**: All database access MUST use parameterised statements. Building SQL from user input by string concatenation or formatting MUST be detected and fail the build.
- **FR-016**: Every API endpoint MUST validate input on the server, whatever the client checks. Validation covers type, required fields, length and size limits, allowed values (enums), formats (dates, ids, emails, MIME types), and unknown fields (rejected). The rules MUST be catalogued in one table per endpoint (see plan).
- **FR-017**: Uploaded recordings MUST be checked by content signature as well as declared type. A file whose bytes are not a permitted audio format MUST be rejected. Recordings MUST be served with `Content-Disposition` and `nosniff` so they can never render as a page.
- **FR-018**: The API MUST answer cross-origin browser requests only for origins on an explicit allow-list: the production domain and `www`, plus explicitly named preview origins. Wildcards are not allowed in production, and the allow-list MUST be validated at start-up, which fails on an empty list or `*` in production.
- **FR-019**: The server MUST NOT fetch any URL, host, or address supplied or influenced by a user. If an outbound fetch is ever added, it MUST:
  - use a fixed allow-list of hosts;
  - refuse private, loopback, link-local and metadata addresses after DNS resolution;
  - refuse redirects to such addresses;
  - enforce a short timeout and size cap.
  An automated test MUST guard this.
- **FR-020**: Error responses MUST be generic (`{"error": message}`) and MUST NOT include stack traces, SQL, file paths, or internal ids. Details go to the security log with the request id.

#### Task 4: Authentication and sessions

- **FR-021**: Passwords MUST be stored only as salted, slow, one-way hashes, with parameters at or above current OWASP guidance (now 600,000 PBKDF2-SHA256 iterations or an equivalent memory-hard function). Comparison MUST take constant time. The stored record MUST encode its algorithm and cost so hashes are upgraded transparently at the next successful sign-in.
- **FR-022**: New and changed passwords MUST be at least 12 characters and at most 128. They MUST be checked against a common-password list, and against a public breach corpus by a privacy-preserving range query that never sends the password or its full hash. No composition rules are imposed.
- **FR-023**: Sign-in failures MUST return the same message and take similar time whether or not the account exists, so accounts cannot be enumerated.
- **FR-024**: Board session tokens MUST:
  - be signed with a secret of at least 256 bits;
  - expire within 1 hour;
  - carry issuer, audience, issued-at, expiry and a unique token id;
  - be rejected if the account is inactive, the password has changed, or the token id is on the server-side revocation list.
  Sign-out MUST revoke the token on the server.
- **FR-025**: Each authenticated request MUST re-validate the session: signature, expiry (60-second skew allowance), account status, revocation and role. Role checks MUST happen in the service layer for every privileged action.
- **FR-026**: Sessions MUST end after 30 minutes without activity, and after 8 hours at most even with continuous activity.
- **FR-027**: Sign-in, sign-out, failed sign-in, invite, activation, password change, role change and revocation MUST each write an append-only security event with:
  - time;
  - actor;
  - target;
  - action;
  - outcome;
  - request id;
  - anonymised network token (FR-030);
  - coarse device family (for example "Safari on iOS").
- **FR-028**: Security events MUST NOT contain passwords, tokens, invite secrets, full IP addresses or full user-agent strings.
- **FR-029**: The super admin MUST be able to view recent security events for board accounts.
- **FR-030**: The client network address MUST come only from the trusted proxy's forwarding header. Before any storage or logging, it MUST be truncated (IPv4 to /24, IPv6 to /48) and then turned into a keyed one-way token with a secret salt that rotates every 24 hours. Old salts MUST be destroyed so tokens cannot be linked across days.
- **FR-031**: Each distinct anonymised network token MUST open an anonymous visit session the first time it is seen in a day. The session records:
  - the token;
  - first-seen and last-seen times;
  - request count;
  - the anonymous device ids seen (count only);
  - the Field Notes session codes touched.
  Later requests from the same token in the same day MUST extend that visit session.
- **FR-032**: Anonymous visit sessions and security events MUST be deleted after 90 days. Aggregated counts with no tokens may be kept for reporting.
- **FR-033 (DEFERRED: on hold until Google sign-in ships)**: Board and super-admin accounts MUST require a second factor (an authenticator app, or passkey or Google-enforced 2-Step). Until then, no MFA code paths are exposed. This item is tracked in the plan as blocked.

#### Task 5: API and database

- **FR-034**: Every endpoint that reads or changes a specific record MUST check that the caller may act on it:
  - likes and votes only for the caller's own anonymous device scope;
  - account actions only for the caller's own account, or by the super admin.
  Identifiers MUST be unguessable (at least 64 bits random) wherever they could otherwise be enumerated.
- **FR-035**: Public records (sessions, entries, replies, materials, recordings) are intentionally readable by anyone. They MUST NOT expose device ids, account emails, or internal fields beyond the published contract.
- **FR-036**: All repository code MUST use parameterised queries only (see FR-015), and dynamic identifiers (sort columns and similar) MUST come from a fixed allow-list.
- **FR-037**: The API MUST rate-limit per anonymous device id and per anonymised network address. Each limit returns a 429 with `Retry-After`, and each is logged once per window rather than once per request.

  | Limit | Applies to | Allowance |
  |---|---|---|
  | General | All requests | 120 per minute per device; 1,200 per minute per address |
  | Writes | Entries, replies, materials | 20 per minute per device |
  | Reactions | Likes, votes | 60 per minute per device |
  | Recordings | Uploads | 12 per day per device (exists), 4 per minute per device |
  | Sign-in and activation | Board login | 10 per minute per address |
  | Violation reports | Policy reports | 30 per minute per address |

- **FR-038**: The application MUST connect to the database as a role that can only read and insert application tables (plus the limited updates the domain needs, such as account status). It MUST NOT be able to drop or alter tables, create roles, or read system catalogs beyond the default. Migrations MUST run as a separate, more privileged role that is used only at deploy time.
- **FR-039**: Database storage, snapshots and backups MUST be encrypted at rest with provider-managed or customer-managed keys. The provider's encryption MUST be verified and its evidence recorded. Database connections MUST require TLS.
- **FR-040**: The append-only rule (Constitution IV) MUST be enforced in the database. The application role is denied `DELETE` on entries, replies, materials, recordings and security events, and denied `UPDATE` on all of them except through the author-edit path in FR-040a.
- **FR-040a**: Author edits (Constitution IV, v1.3.0) MUST be stored as append-only revisions. Each edit inserts a new revision row; earlier text is never overwritten. An edit is allowed only when the caller's anonymous device id matches the comment's creator; any other caller is refused (IDOR, FR-034). Edits are rate-limited as writes (FR-037). The edited comment carries a last-edited time, and exports include every revision.

#### Task 6: Infrastructure

- **FR-041**: Secrets (database URLs, token-signing secret, bootstrap token, salt seed, backup key) MUST:
  - live only in the hosting providers' encrypted secret stores;
  - never appear in the repository, build output, logs or client bundle;
  - be listed in an inventory with owner and rotation interval (signing secret every 90 days, and immediately after any suspected leak).
- **FR-042**: Every push MUST scan the repository and its history for committed secrets. A finding MUST block deployment.
- **FR-043**: Dependencies for the website and API MUST be scanned for known vulnerabilities on every push and weekly. High or critical findings with an available fix MUST block deployment. Automated update proposals MUST be enabled. The API container base image MUST also be scanned.
- **FR-044**: The website and API MUST sit behind a web application firewall with managed rules for common attacks (OWASP Top 10, known bad bots) and automatic DDoS mitigation at network and application layers. Edge rate limits must be consistent with FR-037. The edge MUST allow a full room of phones on one address (150 devices) during live sessions.
- **FR-045**: Security-relevant logs MUST be shipped to one central, access-controlled store and kept for 90 days. These include API security events, rate-limit hits, policy violation reports, WAF blocks and deploy events. They MUST be searchable by request id and time.
- **FR-046**: An alert MUST reach the owner within 15 minutes when any of these occurs:
  - more than 20 failed board sign-ins in 10 minutes;
  - any super-admin action;
  - a WAF block spike;
  - a backup failure;
  - a certificate expiring within 14 days.
- **FR-047**: The database MUST be backed up at least daily, and before every migration. Backups MUST be encrypted with a key held separately from the backup storage, kept in a location separate from the primary database, and retained for 30 daily and 12 monthly copies. A restore MUST be drilled quarterly.
- **FR-048**: Deployment MUST be gated by a security check that blocks the deploy on any failure. The check includes:
  - build;
  - unit tests;
  - SQL-construction lint;
  - secret scan;
  - dependency scan;
  - the Playwright browser security suite against the built preview.
- **FR-049**: The Playwright browser suite MUST cover at least:
  - the HTTPS redirect;
  - header presence and values (FR-003, FR-004, FR-006, FR-007);
  - CSP blocking an injected script;
  - framing refused;
  - stored-XSS payloads on every rendering surface;
  - CORS refusal from a foreign origin;
  - the CSRF origin check;
  - sign-in lockout and token expiry;
  - IDOR attempts on likes and votes;
  - rate-limit 429s;
  - recording type spoofing.
  It MUST be runnable locally and by agents through the Playwright MCP integration, and it MUST save an HTML report.
- **FR-050**: A short security runbook MUST document secret rotation, incident steps, restore steps, and how to read the central log. It MUST be linked from `CLAUDE.md`.

#### API contract and versioning

- **FR-051**: API URLs MUST follow the conventions in `docs/api/versioning.md`:
  - plural kebab-case nouns;
  - one identifier type per path position;
  - children nested under their parent, at most one level;
  - `me` for the caller's own sub-resource;
  - actions modelled as resources;
  - no verbs or file extensions;
  - no personal data (emails) in paths or query strings.
- **FR-052**: The major version MUST appear in the path (`/api/vN`). Every answer MUST carry an `API-Version` header, and `GET /api/versions` MUST list versions with their status and dates.
- **FR-053**: Breaking changes MUST ship only as a new major version. Additive changes stay in the current version.
- **FR-054**: A deprecated version MUST keep answering for at least 90 days. During that time it sends `Deprecation` (RFC 9745), `Sunset` (RFC 8594) and `Link: rel="successor-version"`. After the sunset it MUST answer 410 Gone.
- **FR-055**: Path identifiers MUST match `^[A-Za-z0-9_-]{1,64}# Feature Specification: Security Hardening (Full Stack and Database)

**Feature Branch**: `main` (single-user workflow; see constitution)

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Set of rules for security enhancement of this website for full stack and database. Network & Browser: HTTPS and TLS 1.2+, HSTS, CSP, secure HTTP headers, secure cookies. Application security: XSS prevention, CSRF protection, SQL injection protection and prevention, server-side input validation, CORS allow list, SSRF prevention. Authentication: secure password hashing, tracking of accounts via anonymous IP for log, MFA for sensitive accounts (HOLD until Google authentication is set up), session validation, treat each session coming from a unique IP as an anonymous session to be recorded. API & Database: IDOR prevention, parameterized queries, API rate limiting, database least privilege, encryption at rest. Infrastructure: secrets management, dependency vulnerability scanning, WAF and DDoS protection, centralized security logging, encrypted backups, security testing before deployment, Playwright (MCP) for testing the build going forward."

## Context

Field Notes is a public, anonymous-by-default record of what neighbors say at AIA Brooklyn Urbanism sessions. Live session nights put a QR code on a projector, so a crowd of phones arrives at once.

The protected assets are:
- the integrity of the public record, including voice recordings;
- the small set of board accounts that can create sessions;
- the privacy of anonymous contributors.

This spec turns the owner's six security rule groups into testable requirements. Task 1 is the rule that this work is planned and elaborated through spec-kit.

### Current baseline (audited 2026-12-11)

| Area | Already in place | Gap |
|---|---|---|
| Transport | Vercel and Railway serve HTTPS | TLS floor and HSTS (with preload) not declared or verified; no HSTS on the API |
| Browser headers | Cache headers only | No CSP, frame, referrer, permissions, nosniff (site), or cross-origin isolation headers |
| Cookies | Login token is held in memory and sent as a bearer header; no cookies are used | A rule is needed so any future cookie is secure by default |
| XSS | The React bundle escapes by default | About 26 raw-HTML insertion points in prototype scripts need an escaping audit; CSP is missing as a second layer |
| CSRF | Bearer header, no cookies, `AllowCredentials:false` | Not written down or tested as a guarantee |
| SQL | All SQL sits in the repository layer and uses placeholders | No automated guard against string-built SQL |
| Input validation | Service-layer validation; unknown JSON fields rejected; 1 MB body cap | Validation rules are not catalogued per endpoint |
| CORS | Origin allow-list from configuration | Production list not verified; no test |
| SSRF | Server makes no outbound requests to user-supplied addresses | Must stay that way; no guard exists |
| Passwords | PBKDF2-SHA256, 600,000 rounds, salted, constant-time compare | No password-length or breached-password policy; no rehash path |
| Sessions | One-hour signed token; revoked on password change or deactivation | No idle timeout, no server-side revocation list, no audit of sign-ins |
| Rate limiting | Login and activation: 10 per minute per address | The address seen is the proxy's, so all users may share one bucket; no general API limit |
| Logging | Request log (method, path, status, time) | No security-event log, no IP anonymisation, no central collection |
| Database | Railway Postgres, single connection string | The app likely connects as an owner role; at-rest encryption and backup encryption unverified |
| Secrets | Environment variables; `.env` not committed | No rotation procedure; no secret scanning |
| Supply chain | Pinned module and package lock files | No automated vulnerability scanning |
| Edge | Vercel platform protection for the website | No WAF or DDoS layer in front of the API |
| Testing | Unit tests; ad-hoc Playwright scripts | No security test gate before deploy |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Neighbors contribute safely on a hostile network (Priority: P1)

A neighbor scans the QR code at the library on public Wi-Fi. They open the site, record a voice note and back other voices. Nobody on the network can read or alter what they send. A malicious page cannot frame the site, inject script, or make their browser act on the site without them knowing.

**Why this priority**: Every visitor depends on this. Without it, the public record and the projector board can be tampered with live in front of the room.

**Independent Test**: Run the site through an external TLS and header scanner and the pre-deploy browser security suite. Every transport and header check passes, and injected script never runs.

**Acceptance Scenarios**:

1. **Given** a visitor types the plain `http://` address, **When** the page loads, **Then** they are moved to the secure address before any content is served, and later visits never try the insecure address again.
2. **Given** a client offers only TLS 1.0 or 1.1, **When** it connects to the website or the API, **Then** the connection is refused.
3. **Given** a contribution whose text contains markup or script, **When** it is shown on the session page, the poll, and the projector board, **Then** it appears as literal text and no script runs.
4. **Given** another site embeds the Field Notes site in a frame, **When** the frame loads, **Then** the browser refuses to display it.
5. **Given** the page tries to load a script from an unapproved origin, **When** the browser evaluates the security policy, **Then** the script is blocked and the violation is reported.

---

### User Story 2 - Board accounts stay in the right hands (Priority: P1)

A board member signs in to create a session. A stolen password list from another site, guessing, or a copied token cannot take over the account. The super admin can see who signed in and from roughly where, without the system storing anyone's full IP address.

**Why this priority**: Board accounts are the only accounts that can change what the public sees. A takeover lets an attacker publish sessions under the AIA Brooklyn name.

**Independent Test**: Run the security suite's sign-in scenarios: wrong passwords, a burst of attempts, an expired or tampered token, and a revoked account. Then confirm each event appears once in the security log, with an anonymised address.

**Acceptance Scenarios**:

1. **Given** a board member sets a password, **When** it is stored, **Then** only a salted, slow, one-way hash is kept, and the hash parameters can be raised later without forcing a reset.
2. **Given** someone chooses a password shorter than 12 characters or one known from public breach lists, **When** they activate the account, **Then** the password is refused with a plain-language reason.
3. **Given** 10 failed sign-ins from one network address within a minute, **When** the 11th arrives, **Then** it is refused with a "try again" message. Other visitors keep signing in normally.
4. **Given** a token is expired, altered, or belongs to a deactivated account, **When** it is presented, **Then** the request is refused and nothing is changed.
5. **Given** any sign-in, failed sign-in, sign-out, invite, activation, password change, or revocation, **When** it happens, **Then** a security event is recorded with time, account, action, outcome, anonymised network address, and a coarse device description. It never contains a password or token.
6. **Given** Google sign-in is not yet live, **When** this feature ships, **Then** multi-factor sign-in is recorded as deferred (see FR-033), and no partial MFA is exposed.

---

### User Story 3 - The public record cannot be forged, scraped to death, or overwritten (Priority: P1)

Visitors can only add to the record through the intended actions. They cannot read or change data that isn't theirs by guessing identifiers. They cannot run arbitrary database commands, and a script cannot flood the session with fake voices or likes.

**Why this priority**: Constitution IV says the record is append-only and honest. Forged volume would corrupt the room poll and the documentation the committee publishes.

**Independent Test**: Run the security suite's API scenarios against a staging copy. These include SQL injection payloads on every input, identifier guessing, the request floods described in SC-005, and oversized or malformed bodies. The record is unchanged except for legitimate inserts, and the limits trigger as specified.

**Acceptance Scenarios**:

1. **Given** any input field or query parameter containing database syntax, **When** it is submitted, **Then** it is stored or rejected as plain data and never executed.
2. **Given** a visitor changes an identifier in a request to someone else's like, vote, or account, **When** the request is processed, **Then** it can only affect their own anonymous device scope or is refused.
3. **Given** one anonymous device or network address sends requests faster than the published limits, **When** the limit is exceeded, **Then** further requests are refused with a retry time until the window passes. A full room of distinct phones is not throttled.
4. **Given** a request names an internal or external address for the server to fetch, **When** it is processed, **Then** the server makes no outbound request on the user's behalf.
5. **Given** a browser on an origin not on the allow-list, **When** it calls the API, **Then** the browser blocks reading the response.

---

### User Story 4 - Anonymous visits are recorded as anonymous sessions (Priority: P2)

The committee wants to know how many distinct visitors took part, and wants to spot abuse, without identifying anyone. Each visit from a distinct network address becomes an anonymous visit session. The real address is reduced to a non-reversible, regularly rotated token before anything is written.

**Why this priority**: This supports abuse detection and attendance reporting. It must not weaken Constitution V (anonymous by default, minimal data, no trackers).

**Independent Test**: Visit from two networks and from one network twice. Two anonymous visit sessions are recorded, no stored value contains a full IP address, and tokens from yesterday cannot be linked to today's.

**Acceptance Scenarios**:

1. **Given** a first request from a network address in a day, **When** it reaches the API, **Then** an anonymous visit session is opened and keyed by a rotating, salted token of the truncated address.
2. **Given** more requests from the same address in the same period, **When** they arrive, **Then** they extend the same anonymous visit session rather than creating new ones.
3. **Given** the stored security and visit data, **When** it is inspected, **Then** no full IP address appears anywhere: not in the database, logs, backups, or exports.
4. **Given** the retention window has passed, **When** cleanup runs, **Then** visit sessions and their tokens are deleted.

---

### User Story 5 - The owner ships only what passed security checks (Priority: P2)

Before any deploy, the owner, or an agent working for them, runs one command or check. It builds the site, runs the security test suite in a real browser with Playwright, scans dependencies and secrets, and blocks the deploy on failure. Security events from both services are visible in one place.

**Why this priority**: The project deploys often and quickly. A gate prevents regressions in everything above.

**Independent Test**: Introduce a known-bad change, such as removing the security policy header, adding a vulnerable dependency, or committing a fake secret. The gate fails and names the cause. Revert the change, and the gate passes.

**Acceptance Scenarios**:

1. **Given** a change that weakens a security header, **When** the pre-deploy gate runs, **Then** it fails with the header name and expected value.
2. **Given** a dependency with a known high or critical vulnerability, **When** the scan runs, **Then** the gate fails and lists the package and fixed version.
3. **Given** a secret-looking value in a commit, **When** the secret scan runs, **Then** the gate fails before push.
4. **Given** the Playwright browser suite, **When** it runs against the built preview, **Then** it exercises XSS, framing, CSP, CORS, sign-in, rate-limit, and recording-upload scenarios and saves a report.
5. **Given** a production incident, **When** the owner opens the central security log, **Then** events from the website edge and the API appear in one timeline, correlated by request id.

---

### User Story 6 - Data survives loss and theft (Priority: P3)

If the database host fails, or someone obtains a disk or backup file, the record can be restored and the stolen copy is unreadable.

**Why this priority**: This is rare but catastrophic. The record, including voice recordings, is the project's main output.

**Independent Test**: Restore the latest encrypted backup into a scratch database and compare row counts and a recording checksum. Confirm the backup file cannot be read without the key.

**Acceptance Scenarios**:

1. **Given** the daily backup, **When** it is written, **Then** it is encrypted before leaving the database host and stored in a separate location.
2. **Given** a backup file without the key, **When** someone opens it, **Then** no record content is readable.
3. **Given** a restore drill, **When** it is performed quarterly, **Then** the restored data matches production counts and checksums, and the drill is logged in `handoff.md`.

### User Story 7 - The API is predictable and changes never break the site silently (Priority: P1)

The website and any future client talk to one API whose URLs follow a single convention:
- resources are nouns;
- each path position takes one kind of identifier;
- children are nested under their parent;
- no personal data appears in a path.

When the API must change in a way that would break a client, the change ships as a new major version. The old version keeps working, announces its retirement in standard headers, and is retired on a published date.

**Why this priority**: Predictable URLs make authorization checks uniform, and an IDOR hides more easily in irregular routes. Emails in paths leak into logs. A silent breaking change takes the live board down on a session night.

**Independent Test**: Run `api-versioning.spec.ts`. It checks:
- v2 resources and nesting;
- that a session is found by code only through a collection filter;
- that v1 sends deprecation headers;
- that the member routes refuse emails.

**Acceptance Scenarios**:

1. **Given** a client on the deprecated version, **When** it calls any endpoint before the sunset, **Then** it gets a normal answer plus `Deprecation`, `Sunset` and `Link: rel="successor-version"`. **After** the sunset it gets 410 Gone, naming the successor.
2. **Given** a request whose body names a different parent than its URL, **When** it is processed, **Then** it is refused with 400.
3. **Given** a malformed identifier in a path, **When** it is processed, **Then** it is refused with 400 before any lookup.

### Edge Cases

- **Proxy chains**: the API sits behind Railway's proxy, and possibly a WAF. The real client address must come only from the trusted proxy's header, never from a client-supplied one. Otherwise rate limits either lump everyone together or can be bypassed by spoofing.
- **A whole room on one Wi-Fi**: at a session, 50 to 150 phones may share one public address. Limits must be per device id first and per address second, with address limits generous enough for a full room (see FR-043).
- **Projector board in full screen**: CSP and framing rules must not break the map tiles, fonts, QR code, audio playback, or the microphone permission used by voice notes.
- **Old browsers without CSP or HSTS**: they still get server-side validation and output escaping. Headers are a second layer, not the only one.
- **Token theft via XSS**: tokens stay out of persistent browser storage so an injected script cannot steal a reusable credential after reload.
- **Clock skew**: token expiry tolerates a small skew (60 seconds) and no more.
- **Recording uploads**: these are large bodies with their own limit. They must still be rate-limited and type-checked, and must not bypass logging.
- **Breach-list lookup unavailable**: activation still enforces length and a local common-password list, and records that the online check was skipped.
- **Policy violation reports**: these must themselves be rate-limited and size-capped so they cannot be used to flood the logs.
- **Backups during a deploy**: backup and migration must not run at the same time in a way that produces an inconsistent snapshot.

## Requirements *(mandatory)*

### Functional Requirements

#### Task 2: Network and browser

- **FR-001**: The website and API MUST be reachable only over HTTPS. Plain HTTP requests MUST receive a permanent redirect to the HTTPS address before any content is served.
- **FR-002**: The website and API MUST refuse TLS versions below 1.2, offer TLS 1.3, and use only forward-secret cipher suites. Certificates MUST auto-renew, and expiry MUST be monitored with at least 14 days' warning.
- **FR-003**: Every response from the website and API MUST carry `Strict-Transport-Security` with a max-age of at least one year and `includeSubDomains`. The domain MUST be submitted for browser preload once all subdomains are confirmed HTTPS-only.
- **FR-004**: The website MUST send a Content Security Policy that:
  - by default allows only the site's own origin;
  - lists each external origin the site genuinely needs (the API, map tiles, fonts, the Google Maps link target);
  - forbids inline script unless it is hashed or nonce-bound;
  - forbids `eval`-style script, plugins (`object-src 'none'`), and changes to the base URL;
  - restricts form targets to the site's own origin;
  - forbids being framed (`frame-ancestors 'none'`);
  - upgrades insecure requests;
  - reports violations to a collection endpoint.
- **FR-005**: The policy MUST first ship in report-only mode for at least one live session or 7 days, whichever is longer. Once reported violations are resolved, it MUST switch to enforcing mode.
- **FR-006**: Responses MUST include:
  - `X-Content-Type-Options: nosniff`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - a `Permissions-Policy` that allows the microphone only for the site itself and denies camera, geolocation, payment, USB and similar;
  - `Cross-Origin-Opener-Policy: same-origin`;
  - `X-Frame-Options: DENY`, for older browsers.
- **FR-007**: API responses MUST additionally carry `Cache-Control: no-store` on any response containing account or personal data. They MUST carry a restrictive policy (`default-src 'none'; frame-ancestors 'none'`) so a direct visit to the API cannot run content.
- **FR-008**: Server and framework version banners MUST NOT be disclosed in response headers or error bodies.
- **FR-009**: Any cookie the system sets, now or in the future, MUST be `Secure` and `HttpOnly`, MUST set `SameSite=Lax` or stricter, MUST use the `__Host-` prefix where possible, and MUST have the narrowest path and shortest lifetime that works. The automated header test MUST fail on any cookie missing these flags.
- **FR-010**: Board credentials MUST NOT be written to persistent browser storage (localStorage, IndexedDB). They MUST live only in memory or in a cookie that meets FR-009.

#### Task 3: Application security

- **FR-011**: All user-supplied text MUST be output-encoded for its context (HTML text, attribute, URL) on every surface: session page, journal, room poll, projector board, exports and CSV. CSV exports MUST neutralise spreadsheet formula prefixes (`= + - @`).
- **FR-012**: Every place that inserts raw HTML in the shipped UI MUST be inventoried. Each MUST either use only trusted, static strings or pass dynamic values through one shared escaping function. An automated check MUST fail if a new raw-HTML insertion bypasses it.
- **FR-013**: User-supplied URLs MUST be limited to `https:` (and `mailto:` where intended) before they are rendered as links. `javascript:`, `data:` and other schemes MUST be rejected.
- **FR-014**: The system MUST prevent cross-site request forgery for every state-changing request:
  - Credentials MUST be sent only in an explicit header, never in ambient cookies. If cookies are introduced, `SameSite` and an anti-forgery token are required.
  - Cross-origin credentialed requests MUST stay disabled.
  - State-changing requests MUST be refused when their `Origin` header is present and not on the allow-list.
- **FR-015**: All database access MUST use parameterised statements. Building SQL from user input by string concatenation or formatting MUST be detected and fail the build.
- **FR-016**: Every API endpoint MUST validate input on the server, whatever the client checks. Validation covers type, required fields, length and size limits, allowed values (enums), formats (dates, ids, emails, MIME types), and unknown fields (rejected). The rules MUST be catalogued in one table per endpoint (see plan).
- **FR-017**: Uploaded recordings MUST be checked by content signature as well as declared type. A file whose bytes are not a permitted audio format MUST be rejected. Recordings MUST be served with `Content-Disposition` and `nosniff` so they can never render as a page.
- **FR-018**: The API MUST answer cross-origin browser requests only for origins on an explicit allow-list: the production domain and `www`, plus explicitly named preview origins. Wildcards are not allowed in production, and the allow-list MUST be validated at start-up, which fails on an empty list or `*` in production.
- **FR-019**: The server MUST NOT fetch any URL, host, or address supplied or influenced by a user. If an outbound fetch is ever added, it MUST:
  - use a fixed allow-list of hosts;
  - refuse private, loopback, link-local and metadata addresses after DNS resolution;
  - refuse redirects to such addresses;
  - enforce a short timeout and size cap.
  An automated test MUST guard this.
- **FR-020**: Error responses MUST be generic (`{"error": message}`) and MUST NOT include stack traces, SQL, file paths, or internal ids. Details go to the security log with the request id.

#### Task 4: Authentication and sessions

- **FR-021**: Passwords MUST be stored only as salted, slow, one-way hashes, with parameters at or above current OWASP guidance (now 600,000 PBKDF2-SHA256 iterations or an equivalent memory-hard function). Comparison MUST take constant time. The stored record MUST encode its algorithm and cost so hashes are upgraded transparently at the next successful sign-in.
- **FR-022**: New and changed passwords MUST be at least 12 characters and at most 128. They MUST be checked against a common-password list, and against a public breach corpus by a privacy-preserving range query that never sends the password or its full hash. No composition rules are imposed.
- **FR-023**: Sign-in failures MUST return the same message and take similar time whether or not the account exists, so accounts cannot be enumerated.
- **FR-024**: Board session tokens MUST:
  - be signed with a secret of at least 256 bits;
  - expire within 1 hour;
  - carry issuer, audience, issued-at, expiry and a unique token id;
  - be rejected if the account is inactive, the password has changed, or the token id is on the server-side revocation list.
  Sign-out MUST revoke the token on the server.
- **FR-025**: Each authenticated request MUST re-validate the session: signature, expiry (60-second skew allowance), account status, revocation and role. Role checks MUST happen in the service layer for every privileged action.
- **FR-026**: Sessions MUST end after 30 minutes without activity, and after 8 hours at most even with continuous activity.
- **FR-027**: Sign-in, sign-out, failed sign-in, invite, activation, password change, role change and revocation MUST each write an append-only security event with:
  - time;
  - actor;
  - target;
  - action;
  - outcome;
  - request id;
  - anonymised network token (FR-030);
  - coarse device family (for example "Safari on iOS").
- **FR-028**: Security events MUST NOT contain passwords, tokens, invite secrets, full IP addresses or full user-agent strings.
- **FR-029**: The super admin MUST be able to view recent security events for board accounts.
- **FR-030**: The client network address MUST come only from the trusted proxy's forwarding header. Before any storage or logging, it MUST be truncated (IPv4 to /24, IPv6 to /48) and then turned into a keyed one-way token with a secret salt that rotates every 24 hours. Old salts MUST be destroyed so tokens cannot be linked across days.
- **FR-031**: Each distinct anonymised network token MUST open an anonymous visit session the first time it is seen in a day. The session records:
  - the token;
  - first-seen and last-seen times;
  - request count;
  - the anonymous device ids seen (count only);
  - the Field Notes session codes touched.
  Later requests from the same token in the same day MUST extend that visit session.
- **FR-032**: Anonymous visit sessions and security events MUST be deleted after 90 days. Aggregated counts with no tokens may be kept for reporting.
- **FR-033 (DEFERRED: on hold until Google sign-in ships)**: Board and super-admin accounts MUST require a second factor (an authenticator app, or passkey or Google-enforced 2-Step). Until then, no MFA code paths are exposed. This item is tracked in the plan as blocked.

#### Task 5: API and database

- **FR-034**: Every endpoint that reads or changes a specific record MUST check that the caller may act on it:
  - likes and votes only for the caller's own anonymous device scope;
  - account actions only for the caller's own account, or by the super admin.
  Identifiers MUST be unguessable (at least 64 bits random) wherever they could otherwise be enumerated.
- **FR-035**: Public records (sessions, entries, replies, materials, recordings) are intentionally readable by anyone. They MUST NOT expose device ids, account emails, or internal fields beyond the published contract.
- **FR-036**: All repository code MUST use parameterised queries only (see FR-015), and dynamic identifiers (sort columns and similar) MUST come from a fixed allow-list.
- **FR-037**: The API MUST rate-limit per anonymous device id and per anonymised network address. Each limit returns a 429 with `Retry-After`, and each is logged once per window rather than once per request.

  | Limit | Applies to | Allowance |
  |---|---|---|
  | General | All requests | 120 per minute per device; 1,200 per minute per address |
  | Writes | Entries, replies, materials | 20 per minute per device |
  | Reactions | Likes, votes | 60 per minute per device |
  | Recordings | Uploads | 12 per day per device (exists), 4 per minute per device |
  | Sign-in and activation | Board login | 10 per minute per address |
  | Violation reports | Policy reports | 30 per minute per address |

- **FR-038**: The application MUST connect to the database as a role that can only read and insert application tables (plus the limited updates the domain needs, such as account status). It MUST NOT be able to drop or alter tables, create roles, or read system catalogs beyond the default. Migrations MUST run as a separate, more privileged role that is used only at deploy time.
- **FR-039**: Database storage, snapshots and backups MUST be encrypted at rest with provider-managed or customer-managed keys. The provider's encryption MUST be verified and its evidence recorded. Database connections MUST require TLS.
- **FR-040**: The append-only rule (Constitution IV) MUST be enforced in the database. The application role is denied `DELETE` on entries, replies, materials, recordings and security events, and denied `UPDATE` on all of them except through the author-edit path in FR-040a.
- **FR-040a**: Author edits (Constitution IV, v1.3.0) MUST be stored as append-only revisions. Each edit inserts a new revision row; earlier text is never overwritten. An edit is allowed only when the caller's anonymous device id matches the comment's creator; any other caller is refused (IDOR, FR-034). Edits are rate-limited as writes (FR-037). The edited comment carries a last-edited time, and exports include every revision.

#### Task 6: Infrastructure

- **FR-041**: Secrets (database URLs, token-signing secret, bootstrap token, salt seed, backup key) MUST:
  - live only in the hosting providers' encrypted secret stores;
  - never appear in the repository, build output, logs or client bundle;
  - be listed in an inventory with owner and rotation interval (signing secret every 90 days, and immediately after any suspected leak).
- **FR-042**: Every push MUST scan the repository and its history for committed secrets. A finding MUST block deployment.
- **FR-043**: Dependencies for the website and API MUST be scanned for known vulnerabilities on every push and weekly. High or critical findings with an available fix MUST block deployment. Automated update proposals MUST be enabled. The API container base image MUST also be scanned.
- **FR-044**: The website and API MUST sit behind a web application firewall with managed rules for common attacks (OWASP Top 10, known bad bots) and automatic DDoS mitigation at network and application layers. Edge rate limits must be consistent with FR-037. The edge MUST allow a full room of phones on one address (150 devices) during live sessions.
- **FR-045**: Security-relevant logs MUST be shipped to one central, access-controlled store and kept for 90 days. These include API security events, rate-limit hits, policy violation reports, WAF blocks and deploy events. They MUST be searchable by request id and time.
- **FR-046**: An alert MUST reach the owner within 15 minutes when any of these occurs:
  - more than 20 failed board sign-ins in 10 minutes;
  - any super-admin action;
  - a WAF block spike;
  - a backup failure;
  - a certificate expiring within 14 days.
- **FR-047**: The database MUST be backed up at least daily, and before every migration. Backups MUST be encrypted with a key held separately from the backup storage, kept in a location separate from the primary database, and retained for 30 daily and 12 monthly copies. A restore MUST be drilled quarterly.
- **FR-048**: Deployment MUST be gated by a security check that blocks the deploy on any failure. The check includes:
  - build;
  - unit tests;
  - SQL-construction lint;
  - secret scan;
  - dependency scan;
  - the Playwright browser security suite against the built preview.
- **FR-049**: The Playwright browser suite MUST cover at least:
  - the HTTPS redirect;
  - header presence and values (FR-003, FR-004, FR-006, FR-007);
  - CSP blocking an injected script;
  - framing refused;
  - stored-XSS payloads on every rendering surface;
  - CORS refusal from a foreign origin;
  - the CSRF origin check;
  - sign-in lockout and token expiry;
  - IDOR attempts on likes and votes;
  - rate-limit 429s;
  - recording type spoofing.
  It MUST be runnable locally and by agents through the Playwright MCP integration, and it MUST save an HTML report.
- **FR-050**: A short security runbook MUST document secret rotation, incident steps, restore steps, and how to read the central log. It MUST be linked from `CLAUDE.md`.

; anything else is a 400. A body that names a parent different from its URL MUST be refused with 400.
- **FR-056**: The API MUST be deployed before any website release that depends on a new version. The old version is removed only after its sunset.

### Key Entities

- **Security Event**: an append-only record of an authentication or administrative action, a rate-limit trip, or a policy violation. It holds time, actor (account or "anonymous"), target, action, outcome, request id, anonymised network token, device family and short detail. It never holds secrets or full addresses.
- **Anonymous Visit Session**: one per anonymised network token per day. It holds first and last seen, request count, distinct device count, and session codes touched. It is deleted after 90 days.
- **Network Token Salt**: a secret, daily-rotating value used to anonymise addresses. Only the current salt exists, and previous salts are destroyed.
- **Revoked Token**: the token id and its expiry, kept until the token would have expired anyway.
- **Rate-Limit Window**: a transient counter per device id or network token per limit class. It is not persisted beyond its window.
- **Backup Snapshot**: an encrypted database copy with creation time, checksum, key reference and retention class.
- **Secret Inventory Entry**: the name, where it is stored, owner, last rotation, and next rotation. It holds no values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An independent TLS scan rates both the website and the API A or better, and shows no protocol below TLS 1.2.
- **SC-002**: An independent header scan rates the website A or better, and 100% of the headers in FR-003, FR-004, FR-006 and FR-007 are present on all sampled pages and API responses.
- **SC-003**: 0 of at least 50 known XSS payloads run on any rendering surface. These include the session page, poll, projector board, journal and exports.
- **SC-004**: 0 of at least 30 SQL injection payloads per input change data or return data beyond the published contract.
- **SC-005**: A simulated flood of 1,000 requests a minute from one device is reduced to its allowance within 1 minute. 150 distinct devices behind one address can each contribute normally during the same test.
- **SC-006**: No full IP address is found in any stored table, log line, backup or export in a full-text search of a production-like dataset.
- **SC-007**: Every board authentication action in the test suite produces exactly one security event visible in the central log within 5 minutes.
- **SC-008**: The pre-deploy gate catches 100% of the deliberately introduced regressions (removed header, vulnerable package, committed fake secret, string-built SQL, raw-HTML bypass) and passes on a clean tree.
- **SC-009**: A full restore from the latest encrypted backup completes in under 1 hour with matching row counts and recording checksums.
- **SC-010**: Live-session experience is unchanged:
  - voice notes, map, poll, QR code and audio all work with the security policy enforced;
  - no policy violations are reported from legitimate use during a full session;
  - page load time stays within 10% of today's.
- **SC-011**: Zero open high or critical dependency vulnerabilities with an available fix at any release.

## Assumptions

- **Two-stage CSP.** The enforcing policy is only switched on after the report-only run shows legitimate use is not blocked (FR-005). This protects live session nights.
- **Hashing.** Board accounts keep using PBKDF2 at the current cost. FR-021 adds versioned parameters, so moving to a memory-hard function later needs no reset.
- **Bearer tokens.** Board tokens stay in memory and are sent as a bearer header, which already defeats classic CSRF. FR-009 and FR-014 govern any future cookie use, for example when Google sign-in arrives.
- **Anonymous visit sessions.** Daily-rotating salted tokens of truncated addresses satisfy the owner's request to record unique-IP sessions while honouring Constitution V. Full addresses are never stored.
- **Edge provider.** The website already sits on Vercel (platform DDoS protection, firewall available). The API on Railway has no WAF, so a proxying edge provider (for example Cloudflare's free tier) is assumed in front of the API domain. This needs a custom API domain such as `api.aiabrooklynurbanism.com`.
- **Database at rest.** Railway-managed Postgres is assumed to be encrypted at rest by the provider. FR-039 requires verifying and recording this; if it is not confirmed, the database moves to a provider that documents it.
- **Backups.** Off-site encrypted backups go to an object store separate from Railway, encrypted client-side with a key held only in the secret store and the owner's password manager.
- **Central logging.** The free tier of a hosted log service, or the providers' log drains, is enough at this scale (fewer than 50,000 events a day).
- **Playwright MCP.** The project's Playwright security suite is the source of truth. The Playwright MCP server is configured so agents can drive the same flows interactively.
- **MFA.** Deferred until Google sign-in ships (FR-033). No partial implementation is shipped.
- **Out of scope.** Penetration testing by a third party, bug bounty, and formal compliance certification (SOC 2 and similar) may follow later.
