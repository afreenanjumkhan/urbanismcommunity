# 005 · Navigation, discovery and loading states

Owner request, December 3, 2026.

- Back button on every page except Home and the projector view. It returns to the previous page on this site with its scroll position and selections. A page opened directly goes up one level. Browser Back and Forward keep working.
- The menu button stays in the sticky header on every page and at every width. The dropdown uses the accent red and lists Home, Sessions, Live board, Committee and Contact. The projector view keeps its own exit link.
- Space between the header and the sketchbook on Home.
- `robots.txt`, `sitemap.xml` and a footer link. Each listed page opens from a plain path such as `/committee`, because crawlers ignore `#/` addresses. Pages set a canonical address; unknown paths ask not to be indexed.
- Home completes a scroll, swipe or Page Down to the next section. It starts after the gesture ends, never blocks input, and stays off with reduced motion or pinch zoom.
- Skeletons for pictures and videos that are slow to load, with a labelled state for failures.
- One line-icon family (Lucide, ISC), matching the session workspace.
- `borough.svg` is the website icon. `borough-touch.png` is the same mark for home screens.

When a public page is added, add its path to `frontend/public/sitemap.xml`.
