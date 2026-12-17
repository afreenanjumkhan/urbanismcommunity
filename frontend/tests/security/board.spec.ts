import { test, expect } from "@playwright/test";
import { V2, device, requireWritableAPI, MIDWOOD, SITE_ORIGIN } from "./env";

// The room screen shows the same voices and backing as the assembly page.
test("the live board shows the voices and the room poll", async ({ page, request }) => {
  requireWritableAPI();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const headers = { Origin: SITE_ORIGIN, "X-Client-Id": device(), "X-Forwarded-For": "198.51.100.77" };
  const [session] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
  const text = `A bench by the crossing ${Date.now()}`;
  const post = async (t: string) => (await request.post(`${V2}/sessions/${session.id}/entries`, { headers, data: { type: "text", name: "Maria Lopez", text: t } })).json();
  const entry = await post(text);

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/board");
  await expect(page.locator("#wall-status")).toContainText("Live");
  await expect(page.locator("#voice-row")).toContainText(text);
  await expect(page.locator("#poll-bars li").first()).toBeAttached();

  // Backing given on a phone, and a new voice, both reach the screen.
  for (let i = 0; i < 3; i++) await request.put(`${V2}/entries/${entry.id}/likes/me`, { headers: { ...headers, "X-Client-Id": device() + i } });
  await page.getByRole("button", { name: "Room poll" }).click();
  await expect(page.locator("#poll-bars li", { hasText: text }).locator("b")).toHaveText("3", { timeout: 12000 });
  const second = await post(`Just now ${Date.now()}`);
  await expect(page.locator("#voice-row")).toContainText(second.text, { timeout: 12000 });
  expect(errors).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/board.png` });

  // Moving between the assembly and the board keeps both working.
  await page.goto(`/#/sessions/${MIDWOOD}/assembly`);
  await expect(page.locator("#voice-list")).toContainText(text);
  await page.evaluate(() => { location.hash = "#/board"; });
  await expect(page.locator("#voice-row .voice-text").first()).toBeVisible();
  expect(errors).toEqual([]);
});
