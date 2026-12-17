import { test, expect } from "@playwright/test";

// Owner request 2026-12-16: pause and close sit at the bottom left, beside Next stop.
for (const [w, h] of [[1366, 900], [390, 844], [360, 740]] as const) {
  test(`the walk book controls stay together (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript(() => localStorage.setItem("aia-storage-choice-v1", "necessary"));
    await page.goto("/#/home");
    await page.locator(".guide-start").click();
    const next = page.locator('.field-book [data-turn="1"]'), play = page.locator(".walk-play"), close = page.locator(".book-close");
    await expect(next).toContainText("Next stop");
    await page.waitForTimeout(1500);
    const box = async () => Promise.all([next, play, close].map(async (l) => (await l.boundingBox())!));
    const check = async () => {
      const [n, p, c] = await box();
      for (const round of [p, c]) {
        expect(Math.abs(round.width - round.height)).toBeLessThan(1);
        expect(Math.abs(round.y + round.height / 2 - n.y - n.height / 2)).toBeLessThan(3);
      }
      expect(p.x).toBeGreaterThanOrEqual(n.x + n.width);
      expect(c.x).toBeGreaterThan(p.x + p.width);
      return p.x;
    };
    const at = await check();
    const before = await play.getAttribute("title");
    await play.click();
    await expect(play).not.toHaveAttribute("title", before!);
    for (let i = 0; i < 4; i++) { await next.click(); await page.waitForTimeout(1100); }
    await expect(next).toContainText("Back cover");
    expect(Math.abs((await check()) - at)).toBeLessThan(1);
    if (process.env.SHOTS) await page.locator(".field-book").screenshot({ path: `${process.env.SHOTS}/walk-${w}.png` });
    await close.click();
    await expect(page.locator(".guide-start")).toHaveCount(1);
    await expect(page.locator(".guide-start")).toBeFocused();
  });
}
