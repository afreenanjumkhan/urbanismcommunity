# handoff.md — Session checkpoints

Append one block per session. Newest at bottom. Keep each block short:
what changed, what was verified, what is next, anything surprising.

---

## 2026-11-11 · Session 1 · Bootstrap

**Done**
- Repo init, remote `origin` = github.com/starman011/urbanism, spec-kit scaffold (Claude integration), rtk 0.45 installed via brew.
- Prototype `index.html` analyzed: React bundle, hash routing, state doc `aia-field-notes-v1` (sessions, entries, replies, liked, bookmarks, attending, votes, notebook, materials), media in IndexedDB `aia-field-notes-media`.
- Prototype moved to `prototype/index.html`; CSS/JS split verbatim into `frontend/public/legacy/`.
- Backend Go API: domain / service / repository(postgres) / controller(http) / middleware; migrations + seed embedded; Dockerfile + railway.toml.
- Frontend: Vite shell, `src/sync.ts` adapter (boot pull, setItem diff push, 45 s poll), `vercel.json`.
- Docs: constitution v1.0.0, spec/plan/tasks 001, CLAUDE.md, README. Target domain: aiabrooklynurbanism.com.

**Verified**
- `go build ./... && go vet ./...` OK; `tsc --noEmit` OK. Local run status at end of session block below.

**Next**
- T12 service unit tests; T13 Playwright parity test; T14 create Railway + Vercel projects, env vars, attach domain.
- Phase 2: media bytes server-side; research export endpoint.

**Gotchas**
- Bundle validator rejects `null` arrays; API always returns `[]`.

## 2026-11-11 · Session 1b · First production deploy

**Done**
- Railway project `vigilant-amazement`, service `urbanism` (Dockerfile), Postgres plugin added, `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `ALLOWED_ORIGINS` = apex + www. Public API: https://urbanism-production.up.railway.app
- Vercel project `urbanism` (root `frontend`, Vite). `VITE_API_URL` = Railway URL (prod + preview). Domain aiabrooklynurbanism.com (Cloudflare DNS → Vercel); apex 308 → www.
- `.vercel/` link lives at repo root (not `frontend/`); run `vercel --prod` from root.

**Verified**
- `/healthz` 200, `/api/v1/state` returns seeded sessions with CORS for www origin; www bundle has Railway URL baked in; legacy CSS/JS served.

**Gotchas**
- Changing a Railway variable auto-redeploys; `railway redeploy` right after says "cannot be redeployed".
- `vercel --prod` from `frontend/` fails ("Root Directory frontend does not exist"); run from repo root.

## 2026-11-17 · Session 2 · Contact page links

**Done**
- Prototype revision (owner request): filled the contact config in `prototype/index.html` and the identical bytes in `frontend/public/legacy/app.js`. Only the empty `of={...}` object changed: website = aiabrooklyn.org/committee/urbanism/, social (Instagram) = www-fallback.instagram.com/aiabkurbanism/, WhatsApp channel = chat.whatsapp.com/I2ZeCLIYhHaDBdu539fogK, email = urbanism@aiabrooklyn.org. `people` left empty.
- Rationale (constitution I): data-only change to the reference UI; prototype and bundle edited in lockstep so parity holds.

**Verified**
- Prototype `<script>` == bundle and `<style>` == app.css (parity logic re-run in PowerShell; Node not installed on this machine, so `npm run build` was not run).
- Not committed, not pushed.

**Next**
- Run `npm run build` where Node is available before pushing.
- Contact note "Links will appear here once the committee's contact details are confirmed." is now stale; needs a prototype copy change if it should go.

## 2026-11-17 · Agent instructions checkpoint

**Done**
- Read the constitution, `CLAUDE.md`, and this handoff; added `AGENTS.md` with project rules and the requested checkpoint practice.

**Verified**
- Reviewed the instructions against the constitution and standing brief. Documentation-only change; build checks were not run.

**Next**
- Existing follow-ups from Session 2 remain open.

## 2026-11-17 · Build and push checkpoint

**Done**
- Prepared contact-page-links for starman011/urbanism at the owner's request, using the configured afreenanjumkhan commit identity.
- Merged the destination branch history; both contact commits had identical trees.
- Added AGENTS.md and obtained local build tools in .build-tools (not committed).

**Verified**
- Frontend npm run build passed: TypeScript, exact prototype parity, and Vite production build.
- Backend go build ./..., go vet ./..., and go test ./... passed with Go 1.27.1.
- npm ci reported four high-severity dependency findings; versions were not changed.

**Next**
- Push this checkpoint and branch to the requested repository; address dependency findings separately.
- The stale contact note from Session 2 remains open.

## 2026-11-17 · Main workflow and constitution 1.1.0

**Done**
- Merged contact-page-links into the latest starman011/urbanism main, preserving existing main changes and commit authorship.
- Amended constitution to v1.1.0: direct work on main is the default; branches and PRs only on explicit owner request. Rationale: the owner is the sole active user and requested removal of unnecessary branch overhead.
- Aligned AGENTS.md and CLAUDE.md with this workflow. Previous branch push succeeded at 0284027.

**Verified**
- Merged code passed frontend build and prototype parity, plus backend build, vet, and tests.
- New commits use afreenanjumkhan's configured identity; historical authorship is preserved.

**Next**
- Push this verified main checkpoint to starman011/urbanism. Contributor display may take time to refresh.
- Existing dependency findings and stale contact note remain follow-ups.

## 2026-11-17 · Accessible board platform implementation checkpoint

**Done**
- Main push at 568532c succeeded. Started spec 002 on main.
- Revised prototype with owner palette, mobile menu, focus/motion support, image states, consent and board dialogs; regenerated legacy assets with parity checks.
- Added JWT/password services, invitation activation, super-admin board controls, account audit migration, and backend protection for session creation.
- Amended constitution to 1.2.0: owner explicitly requested accounts and a new visual prototype; clarified regeneration and anonymous public access with optional persistence.
- Google sign-in is high priority in backlog.md per owner clarification.

**Verified so far**
- Frontend build/parity and initial backend tests pass. Browser preview works outside the sandbox on 127.0.0.1:5174; mobile menu and create-session sign-in dialog inspected.

**Next**
- Complete security tests, accessibility fixes, README/SVG diagrams, and final validation. Configure private production auth secrets before live account activation.

## 2026-11-17 · Accessible board platform final checkpoint

**Done**
- Completed spec 002 UI, consent, JWT accounts and board authorization. Preserved journal/folder design with the requested red/ink/paper palette; increased reading text and fixed 320/390px overflow.
- Added README architecture/engineering/setup/privacy documentation, two SVG UML diagrams, browser screenshots, and explicit verification limits. Google sign-in remains high-priority backlog.
- Versioned legacy asset URLs and removed year-long immutable caching for fixed filenames so returning visitors receive revised assets.
- Local history was externally rewritten (reflog: "rewrite authorship", base d28a522); requested GitHub main remains 568532c. Their starting trees are identical. Preserve local history and publish the new snapshot as a normal child of GitHub main, without force-pushing.

**Verified**
- Frontend build, TypeScript and exact prototype parity pass; consent behavior test passes.
- Backend build, vet and tests pass, including new token expiry/tampering/revocation, role, bootstrap and anonymous-session-denial tests.
- Browser review at 1440, 390 and 320px; menu opening/Escape/focus, session sign-in gate, dialog focus return, consent reopening and necessary-only selection checked. No journal images missing alt or buttons missing accessible names in DOM inspection. Screenshots in docs/.

**Next / limits**
- Configure AUTH_JWT_SECRET and AUTH_BOOTSTRAP_TOKEN privately on Railway, run the migration in staging, activate akhannyc72@gmail.com, then remove the bootstrap token. No production secrets or credentials were created.
- No local PostgreSQL/Docker: real-database lifecycle verification remains a staging step. Full screen-reader/legal review and throttled-network media checks remain; no compliance certification is claimed.
- See backlog.md for Google sign-in, recovery, dependency audit and organizational review follow-ups. A GitHub push does not verify a production deployment.

## 2026-11-17 · Vector brand and folder-notch checkpoint

**Done**
- Recreated the supplied logo as SVG (white B/slashes, black AIA circle and Brooklyn lettering on Signal Red), stored in frontend/public/media/brand/aia-brooklyn.svg and embedded into the canonical prototype.
- Simplified header page navigation to only the raised label/notch silhouette; removed the separate miniature-folder body/index decorations. Retained labels, active state, focus rings, and mobile disclosure behavior.
- Regenerated legacy assets and versioned URLs. Updated spec 002 refinement notes.

**Verified**
- Frontend build and prototype parity pass. Browser review at 1440px and 320px confirms loaded SVG, correct tab appearance and no horizontal overflow; mobile menu Escape behavior retained.
- Header screenshot saved in docs/brand-header-preview.jpg.
- Required backend build, vet and tests also pass; SVG parses successfully as XML.

**Next**
- Publish to requested GitHub main while preserving the externally rewritten local history (previous source publication: faf83df). Existing auth configuration and staging checks remain as documented above.

## 2026-11-17 · AIA typography revision

**Done**
- Owner asked for fonts similar to the official AIA sites. aiabrooklyn.org sets headings/nav/labels in Knockout (H&FJ) and text in Architype (MCKL, custom for AIA); both are licensed, so open-license stand-ins are used: Oswald for the Knockout role, Figtree for Architype (closest match in a side-by-side render).
- `prototype/enhancements.css`: typography block — `--serif` now Oswald (all 54 heading/title rules), reading-text rules and former Lexend Deca accents on Figtree, serif-tuned negative tracking reset, nav/buttons/eyebrows/status on Oswald.
- Fonts self-hosted (no Google request): `prototype/fonts/*.woff2` (latin, ~70 KB) + OFL licenses; `sync-prototype.mjs` embeds them as data URIs like the logo.

**Verified**
- `npm run build` (tsc, prototype parity, Vite) and privacy test pass. Headless-Edge screenshots of journal, contact, about, sessions (desktop) and journal (390 px) look right.
- Node here is Adobe Photoshop's bundled v22 (copied to a scratch dir), not the constitution's Node 24.

**Next**
- Pre-existing, not caused by this change: at 390 px the journal's margin-note card and topic tabs overflow the right edge.
- Not committed or pushed.

## 2026-11-17 · Spec 003: home page and series navigation

**Done**
- New `#/home` route (default; logo target) via anchored, idempotent swaps in `sync-prototype.mjs`; the bundle mounts an empty `#fn-home` and passes live app state through a ref (`fnState`). `prototype/enhancements.js` renders it: interactive block map (pointer lift, idle wave, tap a block for a real field note, keyboard "Show another field note"), record counts with count-up, next/most recent session, numbered folder cards.
- Nav order Home, About, Journal, Sessions, Archives, Records, Contact; each tab shows its series number 01–07 (the old archive-count superscript, which read "04", is gone).
- Red series palette `--red-1`…`--red-7` (logo #B12F30 tints, ink contrast >= 4.5:1) on folder tabs (rise-in and hover growth), journal topic tabs (current = logo red) and home folders.
- Spec, plan, tasks in `specs/003-home-and-series-navigation/`.

**Verified**
- `npm run build` (tsc, parity, Vite), privacy test; sync run twice applies each swap once; bundle parses.
- Screenshots: home and journal at 1400 px, home at a true 390 px (iframe), reduced-motion home (static, counts 4/13/9/0).
- Correction: the 390 px overflow noted in the typography checkpoint was a headless-Edge artifact (its window cannot go below ~500 px, so shots were cropped). Measured at a true 390 px, home and journal do not overflow.

**Next**
- Not committed or pushed. Hover/pointer motion verified by code review, not by an interactive browser session.

## 2026-11-20 · Local Midwood review

- Built the B// campaign home, field journal, two-layer atlas and Assembly 001 pages from the supplied posters and research walls. Added the five named committee portraits and separate professional and committee titles. Afreen confirmed the two titles that LinkedIn did not expose publicly.
- Restored Records and Archives as top-level folder tabs. The original record tools load on demand. The Midwood folder uses the existing public session code and includes both atlases and the poster. A personal draft can be reviewed in the session composer with separate consent. Historical preview folder CL2026 links to the documented Changing Lanes screening.
- Verified TypeScript, production build, prototype parity, privacy test, clean diff check and the Markdown export’s source links. Browser checks covered 320/390/768/1440 widths, journal navigation, map switching, menu Escape, required fields, note downloads, explicit notebook persistence and withdrawal. An isolated local contribution and reply appeared in the matching record. Physical microphone capture, external mail delivery and cross-device synchronization remain outside local verification.
- Preview runs on loopback at http://127.0.0.1:5174/. No publication or push. Pending editorial details include Afreen’s chosen biography and the final venue, registration and accessibility arrangements. See specs/004-midwood-field-guide/review.md.

## 2026-11-21 | Midwood session folders
The homepage now opens Midwood Sessions. Room to gather groups the journal, fieldnotes, atlas, assembly, records and archives, and site photos in one session folder. The committee has its own About page. Removed Changing Lanes from the preview. Verified folder navigation, mobile layout, the privacy test and production build. Open http://127.0.0.1:5174/#/home for local review.

## 2026-11-21 | Location-based Sessions and the Midwood map

Sessions now indexes neighborhoods. Midwood links journal pages and anonymous, categorized field notes to an offline street map drawn from 655 NYC OTI street-centerline segments. The map supports a place picker, keyboard pin positioning, category filtering, and links back to notes. Assembly contains the credited site photographs. The round chapter artwork from Brooklyn midwood - 7.png (identical to - 8.png) and the existing B// mark appear in the shell, workspace, icons and sharing artwork.

The committee desk uses the existing authenticated API for login, invitation activation and session creation. A new folder can carry its own coordinates, journal articles, notes, records and materials. Future neighborhood basemaps use OpenStreetMap tiles. The Midwood basemap loads locally. Personal drafts remain private until submitted. Production hosting was untouched.

Local review uses Vite on 127.0.0.1:5174, the Go API on 127.0.0.1:58142 and an isolated password-protected PostgreSQL cluster on 127.0.0.1:55434. Portable runtimes, database and the owner activation file are in the Windows user temp directory under Midwood-local-api. The ignored frontend/.env.development.local points to this loopback API. First activation requires the designated owner to choose their own password. The local settings and credentials apply only to this preview.

Verified build, prototype parity, privacy test, Go tests and vet. A PostgreSQL integration test exercised active board creation, anonymous rejection, persistence of map coordinates, independent readers and isolation between session records. Browser checks covered desktop, tablet and mobile, round-trip journal navigation, custom keyboard placement, filtering, map-to-note links, Assembly photo paging and the committee sign-in dialog. The current venue is still to be announced.

## 2026-11-21 | Direct journal pin links
Red pins and their index entries open the matching Midwood journal page in one action. Returning from a journal focuses its map marker. Field notes link to the journal for a matching place name or coordinates. Verified all three journal round trips, keyboard activation, the Newkirk observation link, and the frontend build.

## 2026-11-21 | Anytime and session-opening folders
Grouped navigation in Midwood and future folders by when visitors use the materials. The Midwood Assembly opens with a place prompt, direct discussion and poll shortcuts, and an expandable photo collection. Checked desktop and mobile navigation, conversation tab restoration, poll focus, build and prototype parity. This is a navigation distinction without time-based access controls.

## 2026-11-21 | Final local preview
The collection now offers both participation paths directly. Opening actions wait for the assembly workspace readiness message. Restored the local preview services and added start-local-preview.ps1 to reuse the existing database after a restart. Checked the homepage, both collection shortcuts, poll and discussion focus, a journal pin, the production build, prototype parity and privacy test. The Sessions page is open for review.

## 2026-11-21 | Midwood Assembly 002
The homepage and Sessions collection now open a dedicated proposal folder. Its overview and place-suggestion tabs use the Assembly 001 cover and dossier styles. Visitors can prepare an email suggestion for the committee. Date and location remain open. Checked keyboard entry and both tabs in the local browser. Production build and prototype parity passed.

## 2026-11-21 | Live Midwood homepage and projector
Paired the shared Assembly 001 map with six full campaign posters on the homepage and a dedicated projector route. The poster clock runs every 30 seconds with manual and pause controls. Visible boards read session entries every five seconds and append new colored pins without closing the current reading or resetting the poster. The Sessions folder opens from a three-poster cover. Checked the real local feed, projector fit, and a two-tab simulated contribution with connection recovery, keyboard navigation and four viewport widths. Build, parity and privacy checks passed. Event attendees on separate devices will need a reachable shared preview URL. All work is local.

## 2026-11-21 | Homepage as an open Midwood folder
Home now uses the Sessions cover styling and the Assembly 001 material navigation, including the anytime and opening-activity groups. Its cover tab folds the map, poster sheets and gathering details in place. Verified keyboard folding, Journal navigation and matching tab destinations, four viewport widths, poster rotation, live note delivery in an isolated two-tab test, projector fit, frontend build and prototype parity. All changes stayed local.

## 2026-11-21 | Assembly entry tab
Combined the timing cue and Assembly link into one folder tab, labeled When we meet / Open Assembly. Mobile uses a full-width action. Confirmed keyboard navigation to the opening activities, current-page state, responsive layout, live-board regression tests, build and parity. Local preview only.

## 2026-11-21 | Mission, five pillars and public research
Home introduces the living record above the Midwood folder. General About includes the five pillars with the supplied credits and new street-level prompts, four editorial formats linked to current Midwood material, a living-record example, and the existing committee profiles. Verified keyboard entry from Home, all four links, mobile layout, roster, build, parity and live board tests. Preview remains local.

## 2026-11-23 | Interactive mission welcome
On first Home entry in a tab, the welcome card offers immediate assembly browsing, five turnable pillar cards and the full About page. Visitors can reopen it from the mission link. Direct session and projection routes bypass it. Verified all five cards, narrow phone access, Enter and Escape, focus return, reload behavior, existing assembly and projection checks, build and prototype parity. Local preview only.

## 2026-11-23 | Neighborhood walk through the five pillars
Replaced the welcome card with an original sectional elevation of an imagined Brooklyn block. An animated pedestrian moves among five labeled stops, each paired with a scenario and an attributed committee pillar. The walk opens on first Home or About entry, replays from About, and allows immediate assembly access. Tested timed progression, pause, direct stops, reduced motion, keyboard dismissal, narrow phone layout, live-board workflows, build and parity. The preview is local.

## 2026-11-23 | About, Committee and session navigation

About now opens the annotated neighborhood walk inline. Selecting a stop moves the red-capped fieldworker, highlights the stop and calls out a drawing detail. Committee has its own route and navigation item with all five profiles. First arrival at Home retains the welcome walk. Home keeps the live map and poster board with one link into Assembly 001, where visitors find the material tabs. Local preview checks cover desktop and phone navigation, direct Committee reload, all portraits, reduced motion, keyboard access and the session board.

## 2026-11-23 | Illustrated first arrival

The site address opens About on a first visit, with the walker at the shaded bench, the opening mission question and immediate access to the five-stop walk or Assembly 001. The separate welcome dialog has been removed. Explicit destinations retain their own URLs. A returning tab opens Home, and visitors who opted into device storage can also return to Home across tabs. Checked the opening choices and drawing at desktop and phone sizes, keyboard and reduced-motion controls, folder navigation and the live board. Local preview only.

## 2026-11-23 | About as the website entrance

The root address and the local launcher open About on every visit. The walker arrives at the bench and progresses automatically when motion is enabled. Visitors can pause, select a street stop or enter Assembly 001 from the first screen. Sessions opens directly to its folder collection. Verification covers the visible opening controls on phone and desktop, reduced motion, repeat visits, deep links and the live board.

## 2026-11-23 | Mission on Home and dedicated Live board

The root, Home and old About links open the same illustrated mission. Sessions keeps the folder collection. Live board opens the Midwood map and rotating posters, with projector exit returning to the board. Only the board and projector poll for live entries every five seconds. Confirmed desktop and phone entry, mobile navigation, legacy About links, profile cards, folder selection, poster timing, live note updates, projector exit, production build and prototype parity. Local preview only.

## 2026-11-23 | Interactive research formats

Replaced the four flat editorial cards with a tabbed folder showing credited Midwood material for Field Notes, Urban Index, Conversations and City Archive. The local section link is #/home/research. Tested keyboard selection, four preview images and destinations, phone layout, prototype parity and the frontend build. The earlier street walk design is preserved.

## 2026-11-23 | Assembly 002 location open

Updated the Assembly 002 card, folder, suggestion prompt and email subject to leave its location undecided. Previous folder and suggestion URLs resolve to the new assembly-002 route. Verified the card and suggestion navigation in the local browser and passed frontend build and parity checks.

## 2026-11-23 | Consistent site typography

The guide and embedded session tools use local Figtree, including headings, research tabs, controls and the street annotation. Page titles share a responsive scale. The preview server permits the canonical font directory and the shell preloads the regular face. Verified the browser loaded Figtree, checked rendered text on the primary routes and in the session frames, and reviewed desktop and small-phone layouts. All changes stayed local.

## 2026-11-23 | Midwood history folder and session cover

Added six cited street and place histories to the Midwood Records & archives folder, with five local image thumbnails and a linked transcription for the Kings Highway cornerstone. Both the Sessions collection and the Midwood overview feature the credited collage from the supplied atlas. Restarted the local frontend and verified the build, prototype parity, mobile layout, folder navigation and browser checks. The original ceremony photograph is available through its library record.


## 2026-11-25 | Midwood assembly invitation and record folder

Reworked the local assembly header around the poster, date, time, venue and contribution action. Replaced the large record callout with a folder header and conversation link. The committee poster and two atlases now have illustrated links that stack as compact rows on phones. Verified the build, prototype parity, 1366 px and 390 px layouts, contribution and upload dialogs, plans, tabs, material URLs and navigation in both directions. Local preview only.

## 2026-11-25 | Illustrated street walk and five pillars

Detailed the conceptual Brooklyn street section with foliage, shop displays, furnishings and rooftop features. Visitors can select a scene directly and view its enlarged detail. Birds, a falling leaf and the shop sign follow the walk playback and reduced-motion preferences. Reflowed the five principles with their source credits and field questions, including a direct #/home/pillars link. Verified all five stops, keyboard navigation, pause, reduced motion, title and question spacing from 320 to 1280 px, prototype parity and the frontend build. Local preview only.

## 2026-11-25 | Session poll highlight

Opening the session poll scrolls to a named, focused poll card with a burgundy outline, tinted surface and matching Session poll label. The highlight follows keyboard focus through the choices and clears when focus leaves. Verified mouse and keyboard entry, repeated opening, switching to discussion, phone and desktop placement, frontend build and prototype parity in the local preview.

## 2026-11-25 | Upstairs table plant

Centered the upstairs plant on its table in the homepage street drawing and verified that the pot base meets the tabletop in the served SVG.

Refreshed the street drawing URL in both homepage views and rebuilt the frontend to replace the older bundled illustration. Checked the rendered upstairs table in a browser close-up.

## 2026-11-25 | AIA Brooklyn walker cap

The homepage walker wears a red AIA BK cap. The walk caption and accessible image label identify the guide as an AIA Brooklyn member. Verified desktop and phone rendering, stop selection, the frontend build and prototype parity. Local preview only.

## 2026-11-25 | Storyteller at the opening

The AIA BK guide introduces the illustrated walk beside the mission headline with a gesture and a first-person invitation to the bench. The opening and walking figures share the same artwork. Verified desktop and phone layouts, stop selection, prototype parity and the local frontend build.

## 2026-11-25 | Guided walk opening

The guide welcomes visitors from the illustrated bench scene with a brief gesture. Start the walk takes visitors to the first stop, moves keyboard focus there and honors reduced motion. The five stops use the guide’s first-person voice. Verified desktop and phone layouts, keyboard restart, manual progression, frontend build and prototype parity. Local preview only.

## 2026-11-25 | Architect’s open sketchbook

Replaced the repeated street backdrop in the homepage opening with facing notebook pages. The original graphic AIA BK guide introduces a new annotated bench study with a keyboard-operable close-up. Verified the spread on desktop and small phones, close-up toggle, start at the bench, reduced-motion behavior, frontend build and prototype parity. Local preview only.

## 2026-12-01 | Closed sketchbook walk and WhatsApp contact

Home starts with the illustrated field-book cover. Take the walk opens the animated street and the guide’s notes inside the book, beginning at the bench. Close book stops playback and returns focus to the cover. Restored the committee’s existing WhatsApp invitation on Contact. Rebuilt the frontend, verified prototype parity, restarted the local preview, and tested five stops, close-up, keyboard use, close/reopen, reduced motion, and the configured contact link at desktop and phone widths.

## 2026-12-01 | Spiral-bound home journal

The closed cloth cover and open walking pages share a metallic spiral and punched binding margin. The cover pivots on the wire and stop notes settle into view when motion is enabled. Checked the cover, all five stops, close-up, close/reopen, keyboard and reduced-motion behavior at desktop and phone widths. Frontend build and prototype parity passed; local preview only.

## 2026-12-01 | Consistent journal scale

The spiral cover and open walk now use the same responsive width and height. Longer notes scroll inside the journal. Verified identical cover and spread dimensions at 1280, 390 and 320 px, plus all five stops, close-up, closing and reopening, keyboard focus, reduced motion, build and prototype parity.

## 2026-12-01 | Landscape journal cover

Aligned the spiral journal to the homepage content width with square corners, a horizontal desktop cover and a compact phone layout. Verified identical closed and open dimensions at 1280, 820, 390 and 320 px, all five stops, close-up, keyboard controls, reduced motion, frontend build and prototype parity.

## 2026-12-01 | Journal pages fit their contents

The cover and walking leaves share a responsive footprint sized to the longest stop. The complete street scales with the paper, and stop buttons wrap on small screens. Removed interior scrolling and automatic horizontal panning. Verified matching cover and spread dimensions, no internal overflow, and navigation controls within the page at desktop, tablet, and two phone widths. Frontend build and prototype parity passed.

## 2026-12-01 | Midwood poster cover

The local spiral journal uses the campaign’s cream, black and red palette, existing B// mark and assembly illustration. Restarted the local preview and verified the cover, matching open dimensions and five stops across desktop and phone widths. Build and prototype parity passed.

## 2026-12-01 | Page turns and Sessions back cover

Manual selections, previous and next controls, and timed playback now turn the journal leaves at the spiral. The fifth stop leads to a B// back cover with a direct Sessions link, a return to the last stop, and a front-cover control. Verified flip direction, timed ending, focus, reduced motion, matching dimensions, and navigation to Sessions at desktop and phone widths. Build and prototype parity passed. Local preview only.

## 2026-12-01 | Split journal page turns

Between walk stops, only the lower notes and sketch turn. Both covers still turn across the entire journal. Verified forward and reverse turns, the bounds of the moving lower page, reduced motion, autoplay through the back cover, and the Sessions link in the local preview. Frontend build and prototype parity passed.

## 2026-12-01 | Seven-second poster rotation

Each of the six posters now displays for seven seconds in the local board preview. Verified the timing of all six, wraparound and pause. Frontend build and prototype parity passed.

## 2026-12-01 | Folder tabs and Cortelyou gathering

The masthead uses four equal-width overlapping folder tabs with curved shoulders and a red index mark on the active tab. Assembly 001 now lists December 15, 6:00–7:45 pm ET at Cortelyou Brooklyn Public Library, with the street address linked to Google Maps. Updated the board, folder, offline reference session, and two digital poster editions. Verified the navigation, address links, and board rendering at 320, 390, 760 and 1280 px. The frontend build and prototype parity passed.

Migration 0004 is ready. Applying it to the existing local PostgreSQL database was blocked by a missing relation file (SQLSTATE 58P01). The transaction rolled back. The local database-backed session still has the previous details; the public preview board and folder show the updated details.

The displayed address now links directly to the Brooklyn Public Library – Cortelyou Branch place pin. Verified the place identifier on the live board and both digital poster editions. Rebuilt the frontend and checked prototype parity.

## 2026-12-01 | Editorial folder navigation

Main navigation shares the editorial folder styles, with equal-width cream tabs, a red selected tab and a continuous red baseline. Verified the active state and navigation at 320, 390, 760 and 1280 px. Frontend build and parity checks passed.

## 2026-12-01 | Committee tab spacing

The navigation sizes its four equal tabs from the longest label and wraps to two columns on small screens. Checked the Committee label’s left and right clearances at nine viewport widths from 320 to 1440 px. Build and parity checks passed.

## 2026-12-01 | Quieter right-aligned navigation

The compact desktop links align with the right edge of the header. The current page has a cream folder shape and red underline. Checked alignment, equal tab widths, balanced Committee padding, and route changes at nine widths. Frontend build and parity passed.

## 2026-12-02 | Moving street sky

The illustrated clouds drift in a seamless loop behind the buildings. Birds continue flying during manual stop selection and while the walk is paused. Verified movement on desktop and mobile, stillness with reduced motion, and a passing frontend build and parity check.

## 2026-12-02 | Seven seconds per walk stop

After opening the journal, the guide advances every seven seconds. Selecting a stop resets the interval during playback and respects an explicit pause. Verified pause, resume, manual selection, reduced motion and the final back cover. Frontend build and parity checks passed.

## 2026-12-02 | Street elevation proportions

Redrew the conceptual walk-up, shopfront and meeting room at a consistent figure scale, with aligned window bays, stoop and landing, stair flights and handrails. Refined the fire escape, tank supports, curb profile, furniture and guide height. Adjusted affected pins and detail crops. Inspected the rendered elevation and verified all five stops on desktop and mobile, seven-second playback, pause, reduced motion, and frontend build/parity.

## 2026-12-03 | Stroller at the crossing

Grounded both stroller tires on the roadway, drew the neighbor pushing it down the ramp, and aligned the drain with the street surface. Checked the updated crossing close-up in the local journal. Frontend build and prototype parity passed.

## 2026-12-03 | Visitor updates published on Vercel

Published the frontend to urbanism-opal.vercel.app (deployment dpl_9PQc1H3nUVoZFDNLV5BBHZHCyJ9h). The mobile menu sits on the right, shared storage consent has Accept and Decline with a footer preference control, and the wider footer links to AIA Brooklyn and AIA National. Added directional section motion, an hourglass during the back cover turn, visit history for reading positions and selections, and the shorter View field notes link. Desktop and mobile browser checks, reduced motion, field-note and session navigation with isolated fixture data, frontend build and prototype parity passed. Verified the live navigation, consent, footer, field notes link and latest elevation directly on the production alias. Deployment scope was Vercel frontend only.

## 2026-12-03 | Navigation, discovery and loading states

Added spec 005: Back button, a menu in the sticky header at every width with Contact, Home spacing, section-by-section scrolling, robots.txt and a 17-page sitemap with plain paths, media skeletons, shared Lucide icons and borough.svg as the website icon. Removed the old horizontal tab styles. Workspace frame links replace their history entry, which removes a Back press that did nothing. The privacy test now loads `prototype/storage-preferences.js`, where the consent code moved.

Verified in Edge at 320, 390, 768, 1366 and 1920 px: menu on every page, Back, Forward and reload with scroll positions, every sitemap path, wheel, Page Down and touch scrolling in both directions, reduced motion, slow and failed pictures. Frontend build, parity, privacy test, Go build, vet and tests passed. No video exists on the site yet; the video skeleton was tested with a temporary element.

The local preview database still returns an internal error (see 2026-12-01), so the local board shows Connection lost. This commit includes the Midwood work from November 20 onward, which had not been committed. Pushed to afreenanjumkhan/urbanismcommunity; a push does not show that production has been deployed.

## 2026-12-03 | Repository and commit credit

The owner confirmed afreenanjumkhan/urbanismcommunity as the only push target, with Afreen Anjum Khan as the sole author. Added this to CLAUDE.md. It replaces earlier notes that name starman011/urbanism. GitHub lists one contributor. Documentation only; build checks were not rerun.

## 2026-12-03 | Spec 005 live in production

Deployed commit a4d74e4 from a clean clone to the Vercel project urbanism (dpl_j3L1sYJxxakbG31B3Pc2LJJLKQLP) and promoted it to aiabrooklynurbanism.com with the owner's approval. Tested the live domain: menu, Back, history, all sitemap paths, section scrolling, skeletons, icon files and the Live board connection. Previous deployment for rollback: dpl_9PQc1H3nUVoZFDNLV5BBHZHCyJ9h. Pushes to GitHub have not started Vercel deployments; deploy with the Vercel CLI until the project is connected to this repository.

## 2026-12-05 | Projector preview: QR code and voices (spec 006, not pushed)

Redesigned /project for the room: question, posters, an Add your voice QR code for aiabrooklynurbanism.com/join, and the Midwood comments and field notes, three at a time, sliding along every eight seconds. Revised after review: quieter layout, controls that hide when idle, the live map in place of the posters (pins for the notes on screen light up), and a Present on a screen button on the Live board. /join opens Assembly 001 with Add your voice highlighted. Local preview only: http://127.0.0.1:5174/project?sample shows labelled sample notes, because the local database still fails. Checked 1920×1080, 1366×768 and 1280×720 fit without scrolling, the QR code decodes at all three, the strip moves and pauses, a new note joins the loop, the empty state, reduced motion and /join on a phone. Build and parity passed. Not committed or pushed. The QR code only works once /join is deployed. Follow-up: card details pinned to the bottom of each card, join address on one line, and the Live board (/board) now is the presentation view; /project redirects there, Exit goes to the Assembly 001 folder, phones show one voice at a time. A Home button sits with the board controls. Room poll (spec 006): entries now carry a server-counted likes field (backend change, needs a Railway deploy); the board alternates map and poll every 20 s, poll ranks the five most appreciated voices with moving bars. go build/vet/test passed with a portable Go 1.27.4; repository SQL not run against a database locally. Checked 390, 1280 and 1920 wide. Later the same day: session poll became the room poll (ballot cards in the conversation style); board poll shares the map frame; venue links show the full Cortelyou library address with Google Maps; voice recordings are stored on the server (migration 0005) and play back for everyone. Found and fixed: every voice note had been rejected by the API (unknown duration field). Tested against a real Postgres via PGlite in the scratchpad (stack.sh) with a second preview on :5175. Railway has not redeployed since migration 0004, so production still shows the old venue.

## 2026-12-11 | Spec 007 security hardening planned (not implemented)

The owner set security rules in six groups: spec-kit planning; network and browser; application security; authentication; API and database; infrastructure. Wrote specs/007-security-hardening/spec.md (50 requirements, 6 user stories, baseline audit), plan.md (research decisions, data model, contracts, phases A–H) and tasks.md (about 70 tasks), plus a quality checklist. Main findings from the audit:
- Passwords already use PBKDF2 at 600k iterations.
- The board token is kept in memory only.
- CORS is an allow-list.
- The server makes no outbound fetches.
- The site has no CSP or security headers.
- The login rate limiter sees the Railway proxy IP, so every visitor shares one bucket.
- There is no general rate limit, no security-event log or IP anonymisation, and the app uses a single database role.
- There is no WAF on the API, no encrypted off-site backups, and no CI scanning or security test gate.

MFA is on hold until Google sign-in. Owner decisions are needed for the API custom domain and edge provider (Cloudflare proposed), the backup store, and the log service. A constitution amendment to v1.3.0 is planned in task T102. No code changed and no commit was made.

## 2026-12-11 | Constitution v1.3.0: anonymous authors may edit their own comments

At the owner's request, Principle IV now lets an anonymous contributor edit the text of their own comments under Add your voice on an Assembly page. To keep the record honest, the amendment requires:
- Only the device id that created a comment can edit it, and only while that id lasts. Without storage consent, that means the same visit.
- Every edit is kept as a new revision; earlier text is never overwritten.
- An edited comment shows an "Edited" mark with the time.
- Edits get the same validation and rate limits as new comments.
- Recorded audio, the author, the original time and the likes do not change.

Rationale: neighbors asked to correct what they wrote, and keeping revisions preserves the append-only intent. Deleting comments is not included. Spec 007 was aligned: FR-040 now allows the revision path, and FR-040a was added; the planned security amendment moves to v1.4.0. The feature itself is not built yet and needs its own spec (008).

## 2026-12-11 | Spec 007 phases A–C and API v2 (not pushed)

At the owner's request, the API now follows REST URL conventions with proper versioning.

**API v2**
- `/api/v2` is a resource-oriented layout: plural nouns, one identifier type per path position, children nested under their parent, `me` for the caller's own like and vote, actions modelled as resources, formats negotiated instead of `.csv`, and opaque member ids so emails never appear in URLs.
- `/api/v1` stays until 2027-03-11. It sends `Deprecation`, `Sunset` and a successor `Link`, then answers 410.
- `GET /api/versions` lists the versions. The policy is in docs/api/versioning.md.
- The website client now uses v2.

**Security**
- API security headers on every answer, with HSTS in production.
- Website headers in vercel.json. The CSP is report-only, with reports going to `POST /api/v2/csp-reports`.
- Rate limits per device and per address, replacing the login limiter, which saw only Railway's proxy address.
- The client IP is read only from the trusted proxy header (production default: right-most `X-Forwarded-For`).
- The cross-site write check (OriginGuard).
- Production refuses to start with a wildcard or `http` entry in `ALLOWED_ORIGINS`.
- Caller-supplied request ids are sanitised.
- Recordings are checked by their bytes, not their declared type.
- CSV export cells are guarded against spreadsheet formulas.
- Build-time guards: no SQL built from strings, and no outbound HTTP.

**Bug found by the new suite and fixed:** a NUL byte in a comment returned 500 (PostgreSQL rejects it), and the text cap could split a multi-byte character. The text cleaner now strips control characters and cuts only between characters.

**CI and tooling:** `.github/workflows/security.yml` (gitleaks, go test, govulncheck, Trivy, npm audit, build, Playwright suite against Postgres), Dependabot, `.gitleaks.toml`, and `.mcp.json` (Playwright MCP). New npm scripts: `test:security` and `security:gate`.

**Verified locally:**
- `go build`, `go vet` and `go test` pass.
- The frontend build (types, parity) passes.
- Playwright against PGlite and the API on 58150 with the site on 5175: 17 passed, 2 skipped (live-site checks).
- `npm audit`: 0 vulnerabilities.
- The real pages call only v2 (snapshot, journal-posts, nested entry create 201) with no page errors.

**Not run locally:**
- `govulncheck`: the trimmed portable Go has no `go/types`.
- gitleaks: not installed.

Both run in CI.

**Deploy order:** Railway (API) first, then Vercel.

## Checkpoint 2026-12-11: production redeploy (API v2 + Midwood restore)
- Railway CLI signed in; `railway up --service urbanism --environment production --ci` from the repo root (service root dir is `backend/`). API v2, security headers and v1 Deprecation/Sunset headers live.
- Production had lost session FN4A2F37D, so the Assembly frame showed "not found". Added idempotent `0006_midwood_restore.sql`; session is live again. (Spec 007's planned security migration becomes 0007.)
- Vercel production redeployed with the v2 client and Report-Only CSP; live Assembly frame verified in Edge ("Add your voice" visible).
- Uncommitted: all spec 007 work plus 0006 migration. Not pushed to GitHub yet.
- Open: AUTH_JWT_SECRET not set on Railway (board sign-in disabled). Photo notes store only the caption, not the image — propose spec 008 (photo uploads with EXIF stripping, live-board preview, author edits).
- Fix (same day): site `X-Frame-Options: DENY` / `frame-ancestors 'none'` blocked the same-origin session frame on the Assembly page (no "Add your voice", discussion dead). Changed to SAMEORIGIN / 'self' in frontend/vercel.json and site-headers test; redeployed; verified live in Edge that the frame loads and the composer opens (text / photo / voice).

## Checkpoint 2026-12-13: spec 007 phase 2 + phase D (local, not pushed)
- Migration 0007_security.sql: security_events, visit_sessions, revoked_tokens, net_salt.
- Service: Anonymiser (IPv4 /24, IPv6 /48, HMAC under a daily salt, 16-hex token); Security.Record (scrubs tokens/addresses, caps fields, slog kind=security); hourly 90-day retention; DeviceFamily.
- Auth: versioned hash `pbkdf2-sha256$600000$salt$key`, legacy `salt:key` upgraded on next sign-in; claims jti/iss/aud/iat; 8-hour cap; server-side sign-out (`DELETE /auth/tokens/current` revokes the jti); password policy (12–128, common/pattern check via SecLists 10k core match, HIBP range check, `PASSWORD_BREACH_CHECK=off`).
- Events: login, login_failed (target = opaque member id, never the typed address), logout, activate, invite, revoke, rate_limited (once per key per window). `GET /api/v2/security-events` for super admin.
- Visits middleware: one anonymous visit session per network per day, flushed every 10 s and on shutdown.
- Website: 30-minute idle sign-out (also revokes on the server); `auth.securityEvents()`.
- Tests: Go unit tests for all of the above; Playwright `auth.spec.ts` (5 tests). Suite 22 passed / 2 skipped. Local DB check: no IP-shaped values in security tables, entries or replies.
- Open: T057 board-panel UI, visits.spec.ts, T063 visits export, T064 check-no-ip script, phase A docs (T006–T008), phase C escaping/inline handlers (T030, T037, T038), phases E–G.
- Production note: board members must sign in again after deploy (old tokens lack jti/aud). If the super admin activated before this deploy, her hash upgrades automatically at next sign-in.

## Checkpoint 2026-12-14: board access requests (spec 007 US8, local, not pushed)
- Owner decisions: super admin stays akhannyc72@gmail.com; requests notify in the panel only (no email service); requests work alongside invitations.
- Migration 0008_access_requests.sql; `POST|GET /api/v2/members/requests`, `PATCH /api/v2/members/requests/{requestId}`. Neutral 202 answer; super-admin address never stored; 3 pending per address, 200 total, 30-day expiry; accepting declines other requests for the same address and never touches active accounts.
- UI: "Request committee access" on the committee desk and "Request board access" in the board panel; super admin sees "N board access requests are waiting" with a review dialog (unconfirmed-email warning, duplicate flag, Accept/Decline). Request data rendered as text only.
- Fixed a corruption in specs/007/spec.md, committed in 9f7e40c: a JS `replace` with "$`" in the replacement had pasted a second copy of the spec's first half into FR-055. Lesson repeated: never use String.replace with replacement strings containing `$`; use indexOf/slice or split/join.
- Suite: 24 passed, 2 skipped (live-site only).

## Checkpoint 2026-12-14 (later): spec 007 completion pass (local, not pushed)
- Pushed and deployed earlier today: a446e45 (phase D + access requests). Railway and Vercel verified live; the Vercel upload hung once and was retried from a clean worktree of the commit.
- Since then, not pushed:
  - super-admin security log (committee desk and board panel);
  - `GET /api/v2/visit-summaries` (super admin only, because the archive export is public);
  - `backend/cmd/checknoip` (in CI);
  - HTML sink ratchet `frontend/scripts/check-html-sinks.mjs` (13 reviewed baseline findings; in the gate and CI);
  - `docs/security/` (runbook, secrets inventory, validation catalogue, evidence);
  - `scripts/pre-commit.sh`;
  - constitution v1.4.0 (principle VII Security Baseline);
  - CSP switched from Report-Only to enforced, with `font-src 'self' data:` added. Live report collection showed only data: font violations. Verified with the exact headers through `frontend/scripts/serve-with-headers.mjs`, which CI now uses instead of the Vite dev server;
  - `browser.spec.ts` (framing blocked, injected inline script blocked, tokens never in storage).
- Gate: Go 7 packages ok, npm audit 0, Playwright 27 passed / 2 skipped, checknoip ok.
- Open, owner decisions: phase E (DB roles, TLS evidence, encrypted backups and storage provider, restore drill), phase F (Cloudflare in front of the API, origin lock, Vercel firewall, log service, alerts), hstspreload submission, SSL Labs and securityheaders grades after the CSP deploy, optional email notice for access requests, v1 removal after 2027-03-11.

## Checkpoint 2026-12-14 (morning): owner decisions on phases E–F
- Backups: Railway backups only. Firewall: platform DDoS mitigation plus the built-in rate limits; no Cloudflare. Logs: Railway logs plus GitHub workflow alerts. Recorded in docs/security/runbook.md; T070–T075, T081, T082, T090 and T091 marked deferred.
- The super admin has not activated yet. She was given the steps (committee desk → Activate an invited account → setup token plus her own passphrase). After activation: remove AUTH_BOOTSTRAP_TOKEN from Railway and delete the local token file.

### 2026-12-14 (afternoon): super-admin Administration dialog
- The super admin said that after signing in they could only create sessions. The committee desk now shows one **Administration** button for the super admin, with the pending-request count on the button. It opens a tabbed dialog:
  - Members: list, roles, status, and a Revoke button for active board members.
  - Invite: creates a one-time 24-hour code, with a copy button.
  - Requests: Accept or Decline.
  - Security log: the last 100 events plus 30 days of anonymous visits.
- The dialog opens on Requests when some are waiting.
- `boroughAPI` now also exposes `members`, `invite` and `revoke`.
- New test `tests/security/admin-panel.spec.ts`. The local suite has 29 passed, 2 skipped. The HTML sinks check is unchanged (13).
- `AUTH_BOOTSTRAP_TOKEN` was removed from Railway after the super admin was activated.
- Committee sign-in: Sign in now spans the full width, and the two options for new members (Activate an invited account, Request committee access) are matching cards with a short explanation each. Pushed in 0e42752.
- Create New Session: the latitude and longitude boxes are gone. The form now has three steps, each with icons:
  - Where: 40 clickable Brooklyn neighborhood tags, filtered as you type, plus an OpenStreetMap pin map. You can click or use the arrow keys to move the pin, and zoom in or out.
  - What: title, and a purpose with a character counter.
  - When and where people meet: date and meeting place.
- The pin's position is sent as `mapLatitude`/`mapLongitude`, so the API is unchanged. The new icon helper is `uiIcon`, because `icon()` already exists further down `midwood.js`. New test `create-session.spec.ts`. The local suite has 29 passed, 2 skipped.
- Pin map controls:
  - Drag to pan with pointer events; a tap or click still places the pin.
  - Zoom by scroll wheel or trackpad (around the cursor), two-finger pinch, double-click, and the + and − keys.
  - Zoom buttons with a level readout (10–18), "Centre the map on the pin", and "Show all of Brooklyn".
  - A hint line under the map.
- Tiles are cached and reused while dragging, so the map doesn't flicker.
- Fixed an old `.desk-dialog form button` top margin that spaced out the tags and controls.
- `create-session.spec.ts` now covers zoom buttons, wheel zoom, dragging without moving the pin, and centre-on-pin. The local suite has 30 passed, 2 skipped.
- Create New Session, meeting place linked to the pin both ways:
  - The meeting place moved into step 1 as "Meeting place or address".
  - Address suggestions come from NYC Planning GeoSearch. Choosing one moves the pin (zoom 17) and fills the neighborhood and tag.
  - Dropping the pin fills in the nearest address. If the board member typed their own venue name, it offers "Use this address" instead of overwriting.
  - The CSP `connect-src` now includes `https://geosearch.planninglabs.nyc`, documented in the runbook under "Outside services".
- Form hints now sit outside their labels and are linked with `aria-describedby`.
- Browser tests use `ownNetwork(page)` from `env.ts` so sign-ins don't share a rate-limit bucket.
- Tests replace GeoSearch with fixed replies, including a hostile label. The suite has 30 passed, 2 skipped.

### 2026-12-14 (evening): super-admin moderation (spec 008, constitution v1.5.0)
- Owner decisions:
  - Removing hides content and can be restored. Voice-note audio is erased.
  - The public sees a short notice in place of a removed comment or reply.
  - Session edits overwrite the old details, and each edit is logged.
- Amendment rationale: the owner must be able to take down unethical or harmful content. Hiding instead of deleting, a permanent log and an honest placeholder keep the record append-only in spirit (IV). No one can edit a neighbor's words.
- Server:
  - Migration 0009 adds `removed_at` columns and the `moderation_actions` table.
  - Public SQL applies the notice and filters removed content.
  - New `moderationRepo` and `ModerationService`.
  - Routes: `PATCH /sessions/{id}`, `GET /moderation/items`, `POST /moderation/removals`, `POST /moderation/restorations`, `GET /moderation/actions`.
- Website:
  - Administration has a new Moderation tab: filters, Remove with a reason, Restore, Edit session (reuses the Create New Session form) and the log.
  - Stacked dialogs now get unique heading ids.
- Known limits:
  - The compiled Assembly page still shows a Reply button under a removed comment; the server refuses the reply (404).
  - Material files are kept in the uploader's browser (phase 1), so removal hides the listing only. There are no server bytes to erase.
- Tests: Go all pass; Playwright 32 passed, 2 skipped. The HTML sinks check is unchanged (13).
- Deploy order: Railway first (migration 0009), then Vercel.

## Checkpoint 2026-12-14: folder cards and live session maps (local, not pushed)
- dec1b17: new sessions render as Assembly 002 folder cards in the Sessions collection.
- f121e14: session maps (session map page, projector, field-note pin picker) use live OSM tiles via `liveSurvey()` in `prototype/midwood.js`. Drag, wheel, pinch and +/- zoom, plus "Show all of <area>". Zoom is limited to the session bounds plus 6% padding, up to level 18. Pins carry `--lat/--lon` from `mapPosition` and are projected on each draw. A MutationObserver makes every new `.survey-map` live. Only the projector keeps its view across redraws. `field-map.webp` is no longer used.
- Known old quirk: the field-note form's input handler clears the first `<output>`, which is `#point-readout`.
- Local suite: 32 passed, 2 skipped. Both commits are frontend-only, so a push needs Vercel only.

## Checkpoint 2026-12-16: Records page and server-stored files (spec 009, constitution v1.6.0; live as 71a0cd0)
- Already live since the last checkpoint: 414a491 (session facts), ce69f53, 0a8cf59 and 6f05707 (walk-book buttons).
- Cause of the failed JPEG uploads: files were saved in the uploader's browser, which refuses without storage consent. Nobody else could open them either.
- Amendment rationale: a shared record needs shared files, so the bytes now live in Postgres (migration 0010, `material_files`). Uploads are limited to board members to keep the public site from becoming open file hosting.
- The Records page is now native (`fillRecord()` in `prototype/midwood.js`), with no frame and one sign-in. Open Assembly still uses the frame.
- Fixed: `moderate` was missing from the allowed security events, so moderation was never written to the security log. The moderation log itself was complete.
- Known limit: photos on neighbors' comments are still kept only in their own browser.
- Tests: Go all pass; Playwright 34 passed, 2 skipped.
- Deploy order: Railway first (migration 0010), then Vercel.
- Owner request, same day: migration 0011 renames the ten Midwood WhatsApp photographs to Collage 01 to 10 (title and file name, logged in `moderation_actions`). There is no rename control in the site yet. Files uploaded in the same minute now show in title order.

## Checkpoint 2026-12-16 (later): Field notes redesign and Open Assembly without the frame (spec 010; local, not pushed)
- Field notes: three steps (where, what it is about, what you noticed), the map always visible, category tiles, and two main save buttons marked public and private. A map pin now needs a chosen category; before, everything defaulted to Access.
- Open Assembly: `fillAssembly()` in `prototype/midwood.js` replaces the iframe. It has an inline composer (write or record), voices with replies, the room poll and themes. It refreshes every 10 seconds and redraws only the cards that changed.
- The site no longer links to `/session-workspace.html`. The page is still built and reachable by address; retiring it and `sync.ts` is a separate clean-up.
- Not carried over: "Add a photo" for neighbors. Those photos were never visible to anyone else (they stayed in the contributor's browser). Public photo uploads need an owner decision.
- Records: owner decision, no Download link on file cards. Pictures open larger; documents have an Open link.
- HTML sink baseline went down from 13 to 12.
- Pushed and live as b6320b7. It broke the live board: the assembly reused the name `voiceCard`, and in one shared function scope the later one silently wins. Renamed to `assemblyCard`, and `board.spec.ts` now covers the room screen.
- Walk book: Pause and Close moved from the top right to the bottom left, beside Next stop (owner request). `walk-book.spec.ts` covers three widths.
- c19866f is live. Then, at the owner's request, "Download this record" was removed from the Records page.
