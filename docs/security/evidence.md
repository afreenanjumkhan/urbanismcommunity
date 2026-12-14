# Security evidence log

Dated results that back the success criteria in spec 007.

## 2026-12-11
- **API v2:** live with security headers.
  - `HSTS max-age=63072000; includeSubDomains; preload`
  - `CSP default-src 'none'`
  - nosniff
  - v1 `Deprecation`/`Sunset` headers
- **Playwright security suite:** 17 passed. Covers CSRF, SQL injection, IDOR, uploads, rate limits, XSS and versioning.

## 2026-12-13 / 14 (phase D, US8)
- **Local database scan:** no IP-shaped values in `security_events`, `visit_sessions`, `entries` or `replies` (SC-006).
- **`go run ./cmd/checknoip`:** reports "ok" on the test DB and API log. It now runs in CI after the suite.
- **Suite:** 24 passed, 2 skipped (live only). Adds auth policy, sign-out revocation, the 11th sign-in attempt getting 429, events visible only to the super admin, and the access-request flow with an XSS probe.
- **Content Security Policy:**
  - Live report-only collection over 13 routes plus the session workspace found only `font-src data:` violations, from inline fonts.
  - After adding `data:` to `font-src` and enforcing the policy on a local server with the exact `vercel.json` headers: 0 violations and 0 page errors across all routes, the committee desk, the request form, the Assembly frame and the composer.
  - The full suite passed with the policy enforced.
- **HTML sink ratchet:** 13 baseline findings, all reviewed. Each is static copy, an internal link built with `encodeURIComponent`, or markup that was already escaped. No user-typed values.

## To record later
- SSL Labs grade and securityheaders.com grade after the enforced CSP is live (SC-001, SC-002).
- Restore drill (phase E).
