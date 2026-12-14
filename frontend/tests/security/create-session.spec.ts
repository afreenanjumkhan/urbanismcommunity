import { expect, test, type Page } from "@playwright/test";
import { V2, SITE_ORIGIN, requireWritableAPI, ownNetwork } from "./env";

// Create New Session (spec 002): the place comes from a neighborhood geo tag, an address lookup and a
// pin on the map, never typed coordinates. The address service (NYC Planning GeoSearch) is replaced by
// fixed replies here, so the test never calls it, and its text must stay text. Local stack only.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";

const feature = (lon: number, lat: number, name: string, neighbourhood: string) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { name, borough: "Brooklyn", neighbourhood },
});
const LIBRARY = feature(-73.960272, 40.625904, "975 EAST 16 STREET", "Midwood");
const HOSTILE = feature(-73.9625, 40.6352, '<img src=x onerror="window.__xss=2">', "Ditmas Park");
const NEAREST = feature(-73.95736, 40.62051, "1505 L AVENUE", "Midwood");

async function fakeGeoSearch(page: Page, calls: string[]) {
  await page.route("https://geosearch.planninglabs.nyc/**", async (route) => {
    const url = new URL(route.request().url());
    calls.push(url.pathname);
    const features = url.pathname.endsWith("/reverse") ? [NEAREST] : [LIBRARY, HOSTILE, feature(-80, 30, "FAR AWAY", "")];
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ type: "FeatureCollection", features }) });
  });
}

async function openCreate(page: Page) {
  await ownNetwork(page);
  await page.goto("/#/sessions");
  await page.getByRole("button", { name: "Committee sign-in" }).click();
  const desk = page.getByRole("dialog", { name: "Committee sign-in" });
  await desk.getByLabel("Committee email").fill(ADMIN);
  await desk.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await desk.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Create New Session" }).click();
  return page.getByRole("dialog", { name: "Create New Session" });
}

test.beforeEach(async ({ request }) => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const cfg = await (await request.get(`${V2}/auth/config`)).json();
  test.skip(!cfg.enabled, "board sign-in is not configured on this API");
  await request.post(`${V2}/auth/activations`, { headers: { Origin: SITE_ORIGIN }, data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
});

test("a board member places a new session with a geo tag and the pin map", async ({ page, request }) => {
  const calls: string[] = [];
  await fakeGeoSearch(page, calls);
  const dlg = await openCreate(page);
  await expect(dlg.getByLabel(/latitude|longitude/i)).toHaveCount(0);
  const title = `Pin test ${Date.now()}`;
  await dlg.getByLabel("Session title").fill(title);
  await dlg.getByLabel("Session purpose").fill('<img src=x onerror="window.__xss=1">');
  await dlg.getByLabel("Session date").fill("2027-03-20");

  // Without a pin the form refuses and says why.
  await dlg.getByLabel("Neighborhood", { exact: true }).fill("Newkirk");
  await dlg.getByLabel("Meeting place or address").fill("Midwood Library");
  await dlg.getByLabel("Session title").click();
  await dlg.getByRole("button", { name: "Create session folder" }).click();
  await expect(dlg.getByRole("status").last()).toContainText("Place the session on the map");

  // Typing filters the tags; choosing one sets the name and the pin.
  await dlg.getByLabel("Neighborhood", { exact: true }).fill("midw");
  await expect(dlg.getByRole("button", { name: "Park Slope" })).toBeHidden();
  await dlg.getByRole("button", { name: "Midwood" }).click();
  await expect(dlg.getByLabel("Neighborhood", { exact: true })).toHaveValue("Midwood");
  await expect(dlg.locator(".pin-status")).toContainText("centre of Midwood");

  // Zoom controls and a drag: dragging moves the view, never the pin.
  const level = dlg.locator(".pin-map-level");
  await expect(level).toHaveText("15");
  await dlg.getByRole("button", { name: "Zoom out" }).click();
  await expect(level).toHaveText("14");
  await dlg.getByRole("button", { name: "Zoom in" }).click();
  await expect(level).toHaveText("15");
  let box = (await dlg.locator(".pin-map").evaluate((m) => (m.scrollIntoView({ block: "center" }), null), null), await dlg.locator(".pin-map").boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.wheel(0, -200);
  await expect(level).toHaveText("16");
  await dlg.getByRole("button", { name: "Zoom out" }).click();
  await page.mouse.move(box.x + 200, box.y + 150);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 120, { steps: 6 });
  await page.mouse.up();
  await expect(dlg.locator(".pin-status")).toContainText("centre of Midwood");
  await dlg.getByRole("button", { name: "Centre the map on the pin" }).click();

  // Dropping the pin looks up the nearest address; the typed venue name is kept, with an offer.
  box = (await dlg.locator(".pin-map").evaluate((m) => (m.scrollIntoView({ block: "center" }), null), null), await dlg.locator(".pin-map").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + 60, box.y + box.height / 2);
  await expect(dlg.locator(".geo-nearest")).toContainText("Nearest address: 1505 L Avenue, Brooklyn");
  await expect(dlg.getByLabel("Meeting place or address")).toHaveValue("Midwood Library");
  await dlg.getByRole("button", { name: "Create session folder" }).click();
  await expect(page).toHaveURL(/#\/sessions\/FN[0-9A-F]{8}/);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  expect(calls.every((p) => p.endsWith("/reverse") || p.endsWith("/autocomplete"))).toBe(true);

  const code = decodeURIComponent(page.url().split("/sessions/")[1].split("/")[0]);
  const found = await (await request.get(`${V2}/sessions?code=${code}`)).json();
  const session = Array.isArray(found) ? found[0] : found.sessions?.[0] ?? found;
  expect(session.title).toBe(title);
  expect(session.place).toBe("Midwood Library");
  expect(session.mapLatitude).toBeCloseTo(40.6204, 2);
  expect(session.mapLongitude).toBeGreaterThan(-73.96);
  expect(session.mapLongitude).toBeLessThan(-73.95);

  // The new session appears in Sessions as a folder card like Assembly 002.
  await page.goto("/#/sessions");
  const folder = page.locator(".session-folder", { hasText: title });
  await expect(folder.locator(".catalog-tab")).toHaveText("Midwood");
  await expect(folder.locator(".proposal-cover i")).toHaveText("Mar 20");
  await expect(folder.locator(".tag")).toHaveText("Upcoming session");
  await expect(folder.locator(".catalog-date")).toContainText("March 20, 2027 · Midwood Library");
  await expect(folder).toHaveAttribute("href", `#/sessions/${code}`);
  await expect(page.getByRole("link", { name: new RegExp(`^${title}`) })).toBeVisible();
});

test("the meeting place and the pin follow each other", async ({ page }) => {
  const calls: string[] = [];
  await fakeGeoSearch(page, calls);
  const dlg = await openCreate(page);
  const placeInput = dlg.getByLabel("Meeting place or address");

  // Address to pin: pick a suggestion and the pin, the neighborhood and the tag follow.
  await placeInput.fill("975 East 16");
  const list = dlg.getByRole("listbox", { name: "Address suggestions" });
  await expect(list.getByRole("option")).toHaveCount(2); // the far-away result is dropped
  await expect(list).toContainText(/<img src=x onerror="window.__xss=2">/i);
  await placeInput.press("ArrowDown");
  await placeInput.press("Enter");
  await expect(placeInput).toHaveValue("975 East 16 Street, Brooklyn");
  await expect(dlg.locator(".pin-status")).toContainText("Pin set at 975 East 16 Street, Brooklyn");
  await expect(dlg.getByLabel("Neighborhood", { exact: true })).toHaveValue("Midwood");
  await expect(dlg.getByRole("button", { name: "Midwood" })).toHaveAttribute("aria-pressed", "true");
  await expect(dlg.locator(".pin-map-level")).toHaveText("17");

  // Pin to address: the address came from a suggestion, so dropping the pin replaces it.
  const box = (await dlg.locator(".pin-map").evaluate((m) => (m.scrollIntoView({ block: "center" }), null), null), await dlg.locator(".pin-map").boundingBox())!;
  await page.mouse.click(box.x + 60, box.y + 60);
  await expect(placeInput).toHaveValue("1505 L Avenue, Brooklyn");
  await expect(dlg.locator(".pin-status")).toContainText("Pin dropped near 1505 L Avenue, Brooklyn");
  await expect(dlg.locator(".geo-nearest")).toBeHidden();

  // The hostile suggestion stays text when shown and when chosen.
  await placeInput.fill("<img");
  await expect(list.getByRole("option")).toHaveCount(2);
  await list.getByRole("option").nth(1).click();
  await expect(placeInput).toHaveValue(/^<img src=x onerror=/i);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});
