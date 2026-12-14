# Security runbook

Owner: Afreen Anjum Khan (super admin). Spec: `specs/007-security-hardening/`.

## Before every push
1. Start the local stack (test API on 58150 with sign-in enabled, site on 5175). See `CLAUDE.md` → Security.
2. `cd frontend && npm run security:gate`. It runs npm audit, the build, the HTML sink ratchet, Go vet and tests, and the Playwright security suite.
3. Optional: run `scripts/pre-commit.sh` as a git hook. Install it with `cp scripts/pre-commit.sh .git/hooks/pre-commit`.
4. CI (`.github/workflows/security.yml`) repeats all of this, plus gitleaks, govulncheck, Trivy and the no-IP check.

## Deploy order
1. API first, from the repo root: `railway up --service urbanism --environment production --ci`.
2. Then the website: `npx vercel deploy --prod --yes --archive=tgz --scope starmans-projects-f2514688`.

## Board access
- **Super admin:** `akhannyc72@gmail.com`, activated once with `AUTH_BOOTSTRAP_TOKEN`. Remove that variable from Railway after activation.
- **New members:** either invite them, which gives a 24-hour code, or have them use **Request committee access**. Requests appear on the committee desk and in the board panel.
- **Emails on requests are unconfirmed.** Confirm with the person by phone or in person before accepting. If several requests use the same address, they are flagged; accepting one declines the others.
- **Removing a member:** use **Revoke access**. It takes effect on their next request.
- **Signing out** revokes the token on the server. Sessions end after 30 minutes idle and at most 8 hours after sign-in.

## Reading the security log
- **Where:** committee desk → **Security log** (super admin). The API is `GET /api/v2/security-events`.
- **Events:** sign-in, failed sign-in, sign-out, activation, invite, revoke, access request, accept, decline, rate limit.
- **Network codes** change every day and cannot be turned back into an address. The same code on the same day means the same network.
- **Patterns to look into:**
  - many failed sign-ins from one network code;
  - a burst of access requests;
  - rate limits during a live session. If a whole room is being throttled, raise the per-network limits in `middleware/ratelimit.go`.

## Incidents
| Situation | Do this |
|---|---|
| Suspected stolen board password | Revoke the member, then re-invite them. Rotating `AUTH_JWT_SECRET` on Railway signs everyone out. |
| Leaked `AUTH_JWT_SECRET` | Generate a new 48-byte value, set it with `railway variables --set`, and redeploy. Every token becomes invalid. |
| Flood of junk contributions | Rate limits already cap per device and network. For more, turn on Vercel Attack Challenge Mode and, once the API domain is behind Cloudflare, add a WAF rule. |
| A page breaks after a deploy because of the browser policy (CSP) | Check browser console "Refused to …" lines and `/api/v2/csp-reports` logs. Fix the source; only as a last resort switch `Content-Security-Policy` back to `-Report-Only` in `frontend/vercel.json`. |
| Database loss | See backups below. |

## Retention
- **90 days:** security events and visit sessions.
- **Until expiry:** revoked token ids.
- **One day:** the anonymisation salt.
- **30 days:** pending access requests, after which they expire.
- **After a decision or expiry:** the request's password hash is cleared.

## MFA
Two-step sign-in starts after Google sign-in exists (spec 007 FR-033, on hold by owner decision).

## Owner decisions (2026-12-14)
| Area | Decision | What protects the site today |
|---|---|---|
| Backups | Railway's own Postgres backups only, for now | Railway backups of the database volume. Off-site encrypted dumps (spec 007 T073–T075) are deferred. |
| Firewall and DDoS | No Cloudflare for now | Vercel's and Railway's platform DDoS mitigation, plus the API's per-device and per-network rate limits (FR-037). In an attack, turn on Vercel Attack Challenge Mode (dashboard → Firewall). |
| Logs and alerts | Railway logs plus GitHub alerts; no new service | Railway keeps the API logs; security lines carry `kind=security`. GitHub emails you when the weekly or push security workflow fails. The in-app **Security log** shows sign-in failures, requests and rate limits. |

## Checking things by hand
- **Failed sign-ins:** open the Security log and look for several "Failed sign-in" rows with the same network code.
- **API logs:** `railway logs --service urbanism` from the repo root. Filter with `| grep kind=security`.
- **Before a migration that changes or removes data:** take a manual backup in the Railway dashboard (Postgres service → Backups).

## Revisit these when
The committee grows, a second person deploys, or the site faces sustained abuse. At that point, reconsider off-site backups, Cloudflare in front of the API, and a log service with alerts.

## Outside services the website talks to
The CSP in `frontend/vercel.json` allows only these origins outside our own site and API:

| Service | Used for | What it receives |
|---|---|---|
| `tile.openstreetmap.org` | Map images on session maps and the Create New Session pin map | Which map squares are viewed, and the viewer's IP address |
| `geosearch.planninglabs.nyc` (NYC Planning GeoSearch, added 2026-12-14) | Address suggestions and the nearest address for a dropped pin, in Create New Session only | What a board member types as the meeting place, and where they drop the pin |

The address lookup is used only by signed-in board members creating a session. Requests are sent without cookies or a referrer. Results are checked (NYC bounds, numeric coordinates) and shown as text only. If the service is down, the form still works: type the place and drop the pin by hand.
