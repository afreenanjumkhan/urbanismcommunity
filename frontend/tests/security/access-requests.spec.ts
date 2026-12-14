import { expect, test } from "@playwright/test";
import { V2, SITE_ORIGIN, requireWritableAPI } from "./env";

// Board access requests (spec 007 US8): anyone may ask, only the super admin decides, and the
// form never reveals who is already a member. Same local-only setup as auth.spec.ts.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";
const net = () => `203.0.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 250) + 1}`;
const headers = (ip: string, extra: Record<string, string> = {}) => ({ Origin: SITE_ORIGIN, "X-Forwarded-For": ip, ...extra });

test.beforeEach(async ({ request }) => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const cfg = await (await request.get(`${V2}/auth/config`)).json();
  test.skip(!cfg.enabled, "board sign-in is not configured on this API");
});

test("a request is reviewed and accepted by the super admin, then the member signs in", async ({ request }) => {
  const ip = net();
  const email = `neighbor-${Date.now()}@example.org`;
  const memberPassword = "cortelyou benches at dusk";
  const ask = (data: object) => request.post(`${V2}/members/requests`, { headers: headers(net()), data });

  const first = await ask({ email, name: "Ana Ruiz", note: "Midwood neighbor", password: memberPassword });
  expect(first.status()).toBe(202);
  // Someone else typing the same address is stored too, and flagged for the super admin.
  expect((await ask({ email, name: "Impostor", password: "a totally different phrase" })).status()).toBe(202);
  // Asking with the super admin's address looks the same and is never stored.
  const admin = await ask({ email: ADMIN, name: "Not me", password: "a totally different phrase" });
  expect(admin.status()).toBe(202);
  expect(await admin.text()).toBe(await first.text());
  expect((await ask({ email, name: "Ana", password: "password123456" })).status()).toBe(400);

  // Nobody but the super admin can see or decide requests.
  expect((await request.get(`${V2}/members/requests`, { headers: headers(ip) })).status()).toBe(401);
  await request.post(`${V2}/auth/activations`, { headers: headers(ip), data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
  const token = (await (await request.post(`${V2}/auth/tokens`, { headers: headers(ip), data: { email: ADMIN, password: PASSWORD } })).json()).token;
  const auth = headers(ip, { Authorization: `Bearer ${token}` });

  const list: { id: string; email: string; name: string; sameEmail: number }[] = await (await request.get(`${V2}/members/requests`, { headers: auth })).json();
  const mine = list.filter((r) => r.email === email);
  expect(mine).toHaveLength(2);
  expect(mine.every((r) => r.sameEmail === 1)).toBe(true);
  expect(list.some((r) => r.email === ADMIN)).toBe(false);
  expect(JSON.stringify(list)).not.toContain("password");

  // Before acceptance the member cannot sign in.
  const signIn = () => request.post(`${V2}/auth/tokens`, { headers: headers(net()), data: { email, password: memberPassword } });
  expect((await signIn()).status()).toBe(401);

  const real = mine.find((r) => r.name === "Ana Ruiz")!;
  const decided = await request.patch(`${V2}/members/requests/${real.id}`, { headers: auth, data: { status: "approved" } });
  expect(decided.status(), await decided.text()).toBe(200);
  expect((await signIn()).status()).toBe(201);
  // The impostor's request was declined with it, and cannot be accepted afterwards.
  const impostor = mine.find((r) => r.name === "Impostor")!;
  expect((await request.patch(`${V2}/members/requests/${impostor.id}`, { headers: auth, data: { status: "approved" } })).status()).toBe(404);
  const after: { email: string }[] = await (await request.get(`${V2}/members/requests`, { headers: auth })).json();
  expect(after.some((r) => r.email === email)).toBe(false);
});

test("the committee desk offers the request form, and it shows only a neutral confirmation", async ({ page }) => {
  await page.goto("/#/sessions");
  await page.getByRole("button", { name: /Committee sign-in/ }).click();
  await page.getByRole("button", { name: "Request committee access" }).click();
  const dialog = page.getByRole("dialog", { name: "Request committee access" });
  await dialog.getByLabel("Your name").fill('<img src=x onerror="window.__xss=1">');
  await dialog.getByLabel("Email").fill(`desk-${Date.now()}@example.org`);
  await dialog.getByLabel(/Choose a password/).fill("orchard lantern wren cobble");
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(dialog).toContainText("Request received");
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});
