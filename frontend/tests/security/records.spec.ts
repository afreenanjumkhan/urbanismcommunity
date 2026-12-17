import { test, expect, type APIRequestContext } from "@playwright/test";
import { V2, SITE_ORIGIN, device, requireWritableAPI, ownNetwork, MIDWOOD } from "./env";

// Spec 009: session files are uploaded by board members, kept on the server, and open to everyone.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";
const SHOTS = process.env.SHOTS ?? "";

async function admin(request: APIRequestContext) {
  const base = { Origin: SITE_ORIGIN, "X-Forwarded-For": `203.0.113.${Math.floor(Math.random() * 250) + 1}` };
  await request.post(`${V2}/auth/activations`, { headers: base, data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
  const res = await request.post(`${V2}/auth/tokens`, { headers: base, data: { email: ADMIN, password: PASSWORD } });
  expect(res.ok()).toBeTruthy();
  return { ...base, Authorization: `Bearer ${(await res.json()).token}` };
}

test.beforeEach(() => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
});

test("only board members upload, and only real documents and images", async ({ request }) => {
  const auth = await admin(request);
  const [midwood] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
  const send = (headers: Record<string, string>, name: string, body: Buffer, title = "API file") =>
    request.post(`${V2}/sessions/${midwood.id}/materials`, { headers, multipart: { material: JSON.stringify({ title, category: "other", fileName: name, creditedTo: "Test" }), file: { name, mimeType: "text/html", buffer: body } } });
  const pdf = Buffer.from("%PDF-1.7 test");
  expect((await send({ Origin: SITE_ORIGIN, "X-Client-Id": device() }, "a.pdf", pdf)).status()).toBe(401);
  expect((await request.post(`${V2}/sessions/${midwood.id}/materials`, { headers: auth, data: { title: "no file" } })).status()).toBe(400);
  expect((await send(auth, "page.html", Buffer.from("<html>"))).status()).toBe(400);
  expect((await send(auth, "fake.pdf", Buffer.from("<html><script>alert(1)</script>"))).status()).toBe(400);
  expect((await send(auth, "big.pdf", Buffer.concat([pdf, Buffer.alloc(25 * 1024 * 1024)]))).status()).toBe(400);

  const saved = await (await send(auth, "réport.pdf", pdf)).json();
  expect(saved.mimeType).toBe("application/pdf");
  const url = `${V2}/materials/${saved.id}/file`;
  const got = await request.get(url);
  expect(got.status()).toBe(200);
  expect(await got.body()).toEqual(pdf);
  expect(got.headers()["content-disposition"]).toContain("attachment");
  expect(got.headers()["x-content-type-options"]).toBe("nosniff");

  // Moderation hides the file with its record, and restoring brings it back.
  const mod = (what: string, data: object) => request.post(`${V2}/moderation/${what}`, { headers: auth, data });
  expect((await mod("removals", { kind: "material", id: saved.id, reason: "Off-topic" })).status()).toBe(200);
  expect((await request.get(url)).status()).toBe(404);
  expect((await mod("restorations", { kind: "material", id: saved.id })).status()).toBe(200);
  expect((await request.get(url)).status()).toBe(200);
  expect((await mod("removals", { kind: "material", id: saved.id, reason: "Test clean-up" })).status()).toBe(200);
  const log = await (await request.get(`${V2}/security-events?limit=50`, { headers: auth })).json();
  const seen = log.map((e: { action: string }) => e.action);
  expect(seen).toContain("material_upload");
  expect(seen).toContain("moderate");
});

test("a JPEG uploads without browser storage and opens for another visitor", async ({ page, browser, request }) => {
  await admin(request);
  await ownNetwork(page);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.addInitScript(() => localStorage.setItem("aia-storage-choice-v1", "necessary"));
  await page.goto(`/#/sessions/${MIDWOOD}/records`);
  await expect(page.getByRole("heading", { name: "Session materials" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.locator(".file-card")).not.toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/rec-desktop.png`, fullPage: true });
  const jpeg = await page.screenshot({ type: "jpeg", quality: 60 });

  // Signed out: the button asks for a sign-in, then continues to the upload.
  await page.getByRole("button", { name: "Upload materials" }).click();
  const signIn = page.getByRole("dialog", { name: "Committee sign-in" });
  await signIn.getByLabel("Committee email").fill(ADMIN);
  await signIn.getByLabel("Password").fill(PASSWORD);
  await signIn.getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Upload materials" });
  await expect(dialog).toBeVisible();

  const title = `Library_photo_${Date.now()}`;
  await dialog.locator("input[type=file]").setInputFiles([
    { name: `${title}.JPEG`, mimeType: "image/jpeg", buffer: jpeg },
    { name: "IMG_1.heic", mimeType: "image/heic", buffer: Buffer.from("x") },
    { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not a picture") },
  ]);
  await expect(dialog.getByRole("alert")).toContainText("HEIC");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/rec-dialog.png` });
  await dialog.getByRole("button", { name: "Upload 2 files" }).click();
  // The good file is filed; the bad one stays with the real reason.
  await expect(dialog.getByRole("alert")).toContainText("broken.png: This file's content does not match its name");
  await dialog.getByRole("button", { name: "Remove broken.png" }).click();
  await dialog.getByRole("button", { name: "Close committee desk" }).click();
  const shown = title.replaceAll("_", " ");

  for (const [w, h, name] of [[390, 844, "rec-phone"], [1366, 900, "rec-other"]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const other = await ctx.newPage();
    const csp: string[] = [];
    other.on("console", (m) => { if (/Content Security Policy|violates/.test(m.text())) csp.push(m.text()); });
    await other.goto(`/#/sessions/${MIDWOOD}/records`);
    const card = other.locator(".file-card", { hasText: shown });
    await card.scrollIntoViewIfNeeded();
    await expect.poll(() => card.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1366);
    await card.getByRole("button", { name: `View ${shown}` }).click();
    const picture = other.getByRole("dialog", { name: shown });
    await expect.poll(() => picture.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1366);
    await picture.getByRole("button", { name: "Close committee desk" }).click();
    const [download] = await Promise.all([other.waitForEvent("download"), card.getByRole("link", { name: `Download ${shown}` }).click()]);
    expect(download.suggestedFilename()).toBe(`${title}.JPEG`);
    expect(await other.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(csp).toEqual([]);
    if (SHOTS) await other.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
    await ctx.close();
  }
});
