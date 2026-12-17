import { test, expect } from "@playwright/test";
import { V2, requireWritableAPI, ownNetwork, MIDWOOD } from "./env";

const SHOTS = process.env.SHOTS ?? "";
const URL = `/#/sessions/${MIDWOOD}/fieldnotes`;
test.beforeEach(async ({ page }) => {
  requireWritableAPI();
  await ownNetwork(page);
  await page.addInitScript(() => localStorage.setItem("aia-storage-choice-v1", "necessary"));
});

for (const [w, h] of [[1366, 900], [390, 844]] as const) {
  test(`a field note goes from the form to the session map (${w}px)`, async ({ page, request }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(URL);
    const text = `Shade by the bus stop ${w}-${Date.now()}`;
    const form = page.locator("#field-note"), save = form.getByRole("button", { name: /Add to session map/ });
    await expect(save).toContainText("Public");
    await form.getByLabel("Place or nearest intersection").fill("Avenue J and East 16th Street");
    await form.getByLabel("Your observation").fill(text);

    // A category and a pin are both needed for the map, and the form says which is missing.
    await save.click();
    expect(await form.locator("[name=topic]").first().evaluate((i: HTMLInputElement) => i.validationMessage)).toContain("Choose what");
    await form.getByRole("radio", { name: "Walking & transit" }).check();
    await save.click();
    await expect(form.locator("#point-help")).toHaveText("Drop a pin first: tap the spot on the map.");

    const map = form.locator(".survey-map"), box = (await map.boundingBox())!;
    await map.click({ position: { x: box.width * 0.4, y: box.height * 0.6 } });
    await expect(form.locator("#point-help")).toContainText("Pin placed");
    const pin = (await form.locator(".cross-pin svg").boundingBox())!, now = (await map.boundingBox())!;
    expect(Math.abs(pin.x + pin.width / 2 - now.x - box.width * 0.4)).toBeLessThan(3);
    expect(Math.abs(pin.y + pin.height * 0.94 - now.y - box.height * 0.6)).toBeLessThan(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    if (SHOTS) await form.screenshot({ path: `${SHOTS}/fn-filled-${w}.png` });

    await save.click();
    await expect(page).toHaveURL(/\/map\//);
    const [session] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
    const entries = await (await request.get(`${V2}/sessions/${session.id}/entries`)).json();
    const saved = entries.find((e: { text: string }) => e.text === text);
    expect(saved.tags).toEqual(["Walking & transit"]);
    expect(saved.location).toMatch(/^Avenue J and East 16th Street · 40\.\d+, -73\.\d+$/);
  });
}

test("a journal place fills the form, and a private page needs no category", async ({ page }) => {
  await page.goto(URL);
  const form = page.locator("#field-note");
  await form.getByRole("button", { name: "Hillel Plaza" }).click();
  await expect(form.getByLabel("Place or nearest intersection")).toHaveValue("Hillel Plaza");
  await expect(form.getByRole("button", { name: "Hillel Plaza" })).toHaveAttribute("aria-pressed", "true");
  await expect(form.locator("#point-help")).toContainText("Pin placed");
  await form.locator(".point-target").focus();
  await page.keyboard.press("ArrowUp");
  await expect(form.getByRole("button", { name: "Hillel Plaza" })).toHaveAttribute("aria-pressed", "false");

  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/entries")) sent.push(r.url()); });
  await form.getByLabel("Your observation").fill("Only for me");
  await form.getByRole("button", { name: /Keep in my notepad/ }).click();
  await page.getByRole("link", { name: "Hillel Plaza" }).click();
  await expect(form.getByLabel("Your observation")).toHaveValue("Only for me");
  expect(sent).toEqual([]);
});
