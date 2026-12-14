import { expect, test } from "@playwright/test";
import { requireWritableAPI } from "./env";

// Browser-side protections (spec 007 T022, T027). The framing and CSP checks need the
// production headers, so they skip on a dev server that does not send them.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";

async function sendsPolicy(request: import("@playwright/test").APIRequestContext) {
  const res = await request.get("/");
  return Boolean(res.headers()["content-security-policy"]);
}

test("a foreign page cannot frame the site (FR-006)", async ({ page, request, baseURL }) => {
  test.skip(!(await sendsPolicy(request)), "site under test does not send production headers");
  // about:blank is a different origin from the site.
  await page.setContent(`<iframe id="f" src="${baseURL}" width="800" height="600"></iframe>`);
  await page.waitForTimeout(2500);
  const frame = page.frames().find((f) => f !== page.mainFrame());
  const text = frame ? await frame.locator("body").innerText().catch(() => "") : "";
  expect(text).not.toContain("Brooklyn");
});

test("an injected inline script does not run (FR-004)", async ({ page, request }) => {
  test.skip(!(await sendsPolicy(request)), "site under test does not send production headers");
  const violations: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
  await page.goto("/#/sessions");
  await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.__injected = 1";
    document.body.append(s);
    const img = document.createElement("img");
    img.setAttribute("onerror", "window.__handler = 1");
    img.src = "data:,broken";
    document.body.append(img);
  });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __injected?: number }).__injected)).toBeUndefined();
  expect(await page.evaluate(() => (window as unknown as { __handler?: number }).__handler)).toBeUndefined();
  expect(violations.length).toBeGreaterThan(0);
});

test("board tokens never reach browser storage (FR-010)", async ({ page, request }) => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const password = "lantern orchard cobble wren";
  const api = (process.env.API_URL ?? "http://127.0.0.1:58150").replace(/\/$/, "");
  const origin = new URL(process.env.SITE_URL ?? "http://127.0.0.1:5175").origin;
  await request.post(`${api}/api/v2/auth/activations`, { headers: { Origin: origin }, data: { email: ADMIN, token: BOOTSTRAP, password } });
  await page.goto("/#/sessions");
  await page.getByRole("button", { name: /Committee sign-in/ }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Committee email").fill(ADMIN);
  await d.getByLabel("Password").fill(password);
  await d.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Create New Session" })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  expect(stored).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}\./);
});
