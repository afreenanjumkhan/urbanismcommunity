import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

// Website headers (spec 007 FR-003 to FR-006, FR-009). The headers are declared in
// vercel.json; the static check runs everywhere, the live check when LIVE_SITE_URL is set.
type Header = { key: string; value: string };
const config = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as {
  headers: { source: string; headers: Header[] }[];
};
const all = Object.fromEntries((config.headers.find((h) => h.source === "/(.*)")?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));

function checkHeaders(h: Record<string, string>) {
  expect(h["strict-transport-security"]).toMatch(/max-age=(\d{8,});\s*includeSubDomains/);
  expect(Number(/max-age=(\d+)/.exec(h["strict-transport-security"])![1])).toBeGreaterThanOrEqual(31536000);
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("SAMEORIGIN");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toContain("microphone=(self)");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
  // Enforced since 2026-12-14 (T100): a report-only policy no longer passes.
  const csp = h["content-security-policy"];
  expect(csp, "an enforced content security policy is required").toBeTruthy();
  expect(csp).toContain("font-src 'self' data:");
  for (const d of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'self'", "form-action 'self'"]) {
    expect(csp).toContain(d);
  }
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
  expect(csp).toMatch(/report-uri|report-to/);
}

test("vercel.json declares the required headers for every page", () => {
  checkHeaders(all);
});

test("the live site sends them", async ({ request }) => {
  const live = process.env.LIVE_SITE_URL;
  test.skip(!live, "set LIVE_SITE_URL to check a deployed site");
  const res = await request.get(live!);
  checkHeaders(res.headers());
  const http = await request.get(live!.replace(/^https:/, "http:"), { maxRedirects: 0 }).catch(() => null);
  if (http) expect([301, 308]).toContain(http.status());
});

test("the site refuses to be framed", async ({ page }) => {
  const live = process.env.LIVE_SITE_URL;
  test.skip(!live, "framing is enforced by response headers on the deployed site");
  await page.setContent(`<iframe id="f" src="${live}"></iframe>`);
  await page.waitForTimeout(3000);
  const frame = page.frames().find((f) => f.url().startsWith(live!));
  const loaded = frame ? await frame.evaluate(() => document.body?.innerText.length ?? 0).catch(() => 0) : 0;
  expect(loaded).toBe(0);
});
