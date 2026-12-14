import { expect, test } from "@playwright/test";
import { V2, SITE_ORIGIN, requireWritableAPI } from "./env";

// Create New Session (spec 002): the place comes from a neighborhood geo tag and a pin on the map,
// never typed coordinates, and text typed into the form stays text. Local stack only.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";

test.beforeEach(async ({ request }) => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const cfg = await (await request.get(`${V2}/auth/config`)).json();
  test.skip(!cfg.enabled, "board sign-in is not configured on this API");
  await request.post(`${V2}/auth/activations`, { headers: { Origin: SITE_ORIGIN }, data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
});

test("a board member places a new session with a geo tag and the pin map", async ({ page, request }) => {
  await page.goto("/#/sessions");
  await page.getByRole("button", { name: "Committee sign-in" }).click();
  const desk = page.getByRole("dialog", { name: "Committee sign-in" });
  await desk.getByLabel("Committee email").fill(ADMIN);
  await desk.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await desk.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Create New Session" }).click();

  const dlg = page.getByRole("dialog", { name: "Create New Session" });
  await expect(dlg.getByLabel(/latitude|longitude/i)).toHaveCount(0);
  const title = `Pin test ${Date.now()}`;
  await dlg.getByLabel("Session title").fill(title);
  await dlg.getByLabel("Session purpose").fill('<img src=x onerror="window.__xss=1">');
  await dlg.getByLabel("Session date").fill("2027-03-20");
  await dlg.getByLabel("Meeting place").fill("Midwood Library");

  // Without a pin the form refuses and says why.
  await dlg.getByLabel("Neighborhood or location").fill("Newkirk Plaza");
  await dlg.getByRole("button", { name: "Create session folder" }).click();
  await expect(dlg.getByRole("status").last()).toContainText("Place the session on the map");

  // Typing filters the tags; choosing one sets the name and the pin.
  await dlg.getByLabel("Neighborhood or location").fill("midw");
  await expect(dlg.getByRole("button", { name: "Park Slope" })).toBeHidden();
  await dlg.getByRole("button", { name: "Midwood" }).click();
  await expect(dlg.getByLabel("Neighborhood or location")).toHaveValue("Midwood");
  await expect(dlg.locator(".pin-status")).toContainText("Pin set in Midwood");

  // Zoom controls and a drag: dragging moves the view, never the pin.
  const level = dlg.locator(".pin-map-level");
  await expect(level).toHaveText("15");
  await dlg.getByRole("button", { name: "Zoom out" }).click();
  await expect(level).toHaveText("14");
  await dlg.getByRole("button", { name: "Zoom in" }).click();
  await expect(level).toHaveText("15");
  let box = (await dlg.locator(".pin-map").boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.wheel(0, -200);
  await expect(level).toHaveText("16");
  await dlg.getByRole("button", { name: "Zoom out" }).click();
  await page.mouse.move(box.x + 200, box.y + 150);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 120, { steps: 6 });
  await page.mouse.up();
  await expect(dlg.locator(".pin-status")).toContainText("Pin set in Midwood");
  await dlg.getByRole("button", { name: "Centre the map on the pin" }).click();

  // Clicking the map moves the pin a little east of the tag centre.
  box = (await dlg.locator(".pin-map").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + 60, box.y + box.height / 2);
  await dlg.getByRole("button", { name: "Create session folder" }).click();
  await expect(page).toHaveURL(/#\/sessions\/FN[0-9A-F]{8}/);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  const code = decodeURIComponent(page.url().split("/sessions/")[1].split("/")[0]);
  const found = await (await request.get(`${V2}/sessions?code=${code}`)).json();
  const session = Array.isArray(found) ? found[0] : found.sessions?.[0] ?? found;
  expect(session.title).toBe(title);
  expect(session.mapLatitude).toBeCloseTo(40.6204, 2);
  expect(session.mapLongitude).toBeGreaterThan(-73.96);
  expect(session.mapLongitude).toBeLessThan(-73.95);
});
