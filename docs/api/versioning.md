# API design and versioning

Spec 007 (FR-051 to FR-056). This applies to every endpoint under `/api`.

## Versioning

- **Where the version lives.** The major version is in the path: `/api/v2/...`. Every answer carries an `API-Version` header. `GET /api/versions` lists the versions and their status.
- **Changes that stay in the current version.** These are non-breaking:
  - adding an endpoint;
  - adding an optional request field;
  - adding a response field;
  - adding an enum value that clients already ignore.
- **Changes that need a new major version.** These are breaking:
  - removing or renaming a path, field or enum value;
  - changing a type or a status code;
  - making an optional field required;
  - changing what a field means;
  - tightening validation that existing clients rely on.
- **How a version is retired.**
  - The previous version keeps working for at least **90 days**.
  - During that time every answer from it carries three headers:
    - `Deprecation: @<unix time>` (RFC 9745);
    - `Sunset: <HTTP date>` (RFC 8594);
    - `Link: </api/vN+1>; rel="successor-version"`.
  - After the sunset date the old version answers `410 Gone` with a pointer to its successor.
- **Order of a breaking release.**
  1. Deploy the API with both versions.
  2. Deploy the website on the new version.
  3. Remove the old version after its sunset.

  Never deploy the website ahead of the API.

| Version | Status | Deprecated | Sunset |
|---|---|---|---|
| v2 | current | — | — |
| v1 | deprecated | 2026-12-11 | 2027-03-11 |

## URL conventions

1. **Resources are plural nouns in kebab-case**, for example `/sessions`, `/journal-posts`. Paths never contain verbs (`/login`, `/activate`) or file extensions (`.csv`).
2. **One identifier type per path position.** `/sessions/{sessionId}` always takes an id. Other lookups are collection filters, for example `/sessions?code=FN4A2F37D`, which returns an array.
3. **Children are nested under their parent, one level deep.** For example `/sessions/{sessionId}/entries` and `/entries/{entryId}/replies`. A body may repeat the parent id but must not contradict the URL (400).
4. **The caller's own sub-resource is `me`.** For example `PUT /entries/{entryId}/likes/me` and `PUT /sessions/{sessionId}/votes/me`. These are idempotent.
5. **Actions are modelled as resources.**
   - Signing in creates a token: `POST /auth/tokens`.
   - Signing out deletes it: `DELETE /auth/tokens/current`.
   - Activating creates an activation: `POST /auth/activations`.
   - Inviting creates an invitation: `POST /members/invitations`.
6. **Formats are negotiated.** Use `Accept: text/csv`, or `?format=csv` for plain links.
7. **No personal data in URLs.** Paths and query strings end up in logs, proxies and browser history. Board members are addressed by an opaque `memberId`, never by email.
8. **Status codes:**
   - `200` read;
   - `201` created, with `Location` where the new resource has its own URL;
   - `204` no body;
   - `400` invalid input or malformed path id;
   - `401` sign-in needed;
   - `403` not allowed or foreign origin;
   - `404` missing;
   - `409` conflict;
   - `410` retired version;
   - `429` rate limited, with `Retry-After`.

   Errors are always `{"error": "..."}`.
9. **Identifiers in paths** must match `^[A-Za-z0-9_-]{1,64}$`. Anything else is a 400 before any lookup.
10. **Collections never return `null`.** An empty collection is `[]`.

## v2 reference

| Method and path | Purpose | Replaces in v1 |
|---|---|---|
| `GET /api/versions` | Version index | — |
| `GET /snapshot` | Public record plus the caller's likes and votes | `GET /state` |
| `GET /journal-posts` | Journal | `GET /journal` |
| `GET /exports/archive` | Research archive (JSON, or CSV via `Accept` or `?format=csv`) | `GET /export`, `GET /export.csv` |
| `GET /sessions` `?code=` | List sessions, or find one by code | `GET /sessions`, `GET /sessions/{code}` |
| `POST /sessions` | Create a session (board) | same |
| `GET /sessions/{sessionId}` | One session | — |
| `GET, POST /sessions/{sessionId}/entries` | Voices in a session | `GET /entries?session=`, `POST /entries` |
| `GET, POST /sessions/{sessionId}/materials` | Session materials. POST (board) is `multipart/form-data`: a `material` JSON part, then a `file` part | `GET, POST /materials` (POST: board only, details without a file) |
| `GET /materials/{materialId}/file` `?download=1` | The uploaded file | — |
| `GET /sessions/{sessionId}/votes` | Poll tally | `GET /sessions/{id}/tally` |
| `PUT /sessions/{sessionId}/votes/me` | Cast or change the caller's vote | `PUT /sessions/{id}/vote` |
| `GET, POST /entries/{entryId}/replies` | Replies to a voice | `GET, POST /replies` |
| `PUT, DELETE /entries/{entryId}/likes/me` | Back a voice, or withdraw | `PUT, DELETE /entries/{id}/like` |
| `POST /recordings` | Upload a voice recording (raw audio body) | same |
| `GET /recordings/{recordingId}` | Play a recording (range requests) | same |
| `POST /csp-reports` | Browser security-policy reports | — |
| `GET /auth/config` | Whether board sign-in is enabled | `GET /auth/status` |
| `POST /auth/tokens` | Sign in | `POST /auth/login` |
| `DELETE /auth/tokens/current` | Sign out | — |
| `POST /auth/activations` | Activate an invited account | `POST /auth/activate` |
| `GET /me` | Signed-in account | `GET /auth/me` |
| `GET /members` | Board list with `memberId` (super admin) | `GET /admin/members` |
| `POST /members/invitations` | Invite a member | `POST /admin/members` |
| `DELETE /members/{memberId}` | Revoke a member | `DELETE /admin/members/{email}` |
| `POST /members/requests` | Ask for board access; always 202 when valid | — |
| `GET /members/requests` | Pending access requests (super admin) | — |
| `PATCH /members/requests/{requestId}` | Body `{"status": ...}`, `approved` or `declined` (super admin) | — |
| `GET /visit-summaries?days=` | Daily anonymous visit totals, no network tokens (super admin) | — |
| `GET /security-events?limit=` | Latest security events, newest first (super admin, at most 500) | — |
| `PATCH /sessions/{sessionId}` | Overwrite title, date, endDate, place, neighborhood, desc and map pin (super admin; logged) | — |
| `GET /moderation/items` | Every session, entry, reply and material with original text and removal state (super admin) | — |
| `POST /moderation/removals` | Body `{"kind","id","reason"}`; hides content, reason required; 409 if already removed (super admin) | — |
| `POST /moderation/restorations` | Body `{"kind","id"}`; brings hidden content back; erased audio stays erased (super admin) | — |
| `GET /moderation/actions?limit=` | Permanent moderation log, newest first (super admin, at most 500) | — |

`GET /healthz` stays outside the versioned API for the platform's health checks.
