import { expect, test } from "@playwright/test";
import { MIDWOOD, V2, device, requireWritableAPI } from "./env";

// Stored XSS (spec 007 FR-011, SC-003). Payloads go in through the API like any
// neighbor's comment, then every surface that shows them is opened in a real browser.
const PAYLOADS = [
  "<script>window.__xss=1</script>",
  "<img src=x onerror=\"window.__xss=1\">",
  "<svg onload=\"window.__xss=1\">",
  "\"><script>window.__xss=1</script>",
  "'><img src=x onerror=window.__xss=1>",
  "<iframe src=\"javascript:window.top.__xss=1\"></iframe>",
  "<a href=\"javascript:window.__xss=1\">click</a>",
  "<details open ontoggle=\"window.__xss=1\">",
  "<body onload=window.__xss=1>",
  "<input autofocus onfocus=window.__xss=1>",
  "<math><mtext><table><mglyph><style><img src=x onerror=window.__xss=1>",
  "<style>@import 'javascript:window.__xss=1';</style>",
  "${window.__xss=1}",
  "{{constructor.constructor('window.__xss=1')()}}",
  "<video><source onerror=\"window.__xss=1\">",
  "<object data=\"javascript:window.__xss=1\">",
  "<embed src=\"javascript:window.__xss=1\">",
  "<form><button formaction=javascript:window.__xss=1>x</button></form>",
  "<marquee onstart=window.__xss=1>",
  "<base href=\"javascript:/\">",
];

test.describe.configure({ mode: "serial" });

test("stored payloads render as text on every surface", async ({ page, request }) => {
  requireWritableAPI();
  test.setTimeout(120_000);
  const [session] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
  const marker = "xss-" + Date.now();
  for (const [i, p] of PAYLOADS.entries()) {
    const res = await request.post(`${V2}/sessions/${session.id}/entries`, {
      headers: { "X-Client-Id": device() },
      data: { type: "text", name: `${marker} ${i} ${p}`.slice(0, 80), hood: p.slice(0, 60), text: `${marker} ${p}`, tags: [] },
    });
    expect(res.status()).toBe(201);
  }

  const dialogs: string[] = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); void d.dismiss(); });
  for (const path of [`/#/sessions/${MIDWOOD}`, `/#/sessions/${MIDWOOD}/assembly`, "/board?sample", "/#/sessions"]) {
    await page.goto(path);
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss), `script ran on ${path}`).toBeUndefined();
    const injected = await page.locator("script:not([src]), iframe[src^='javascript'], [onerror], [onload], [onfocus], [ontoggle], [onstart]").count();
    expect(injected, `live markup injected on ${path}`).toBe(0);
  }
  expect(dialogs).toEqual([]);
});
