import { test, expect } from "@playwright/test";
import { V2, device, requireWritableAPI, ownNetwork, MIDWOOD, SITE_ORIGIN } from "./env";

// Spec 010: the assembly is part of the page. No frame, no second scrollbar.
const SHOTS = process.env.SHOTS ?? "";
const URL = `/#/sessions/${MIDWOOD}/assembly`;
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["microphone"] });
test.beforeEach(async ({ page }) => {
  requireWritableAPI();
  await ownNetwork(page);
  await page.addInitScript(() => localStorage.setItem("aia-storage-choice-v1", "necessary"));
});

for (const [w, h] of [[1366, 900], [390, 844]] as const) {
  test(`neighbors write, back and reply on one page (${w}px)`, async ({ page, request }) => {
    const errors: string[] = [], run = `${w}-${Date.now()}`;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
    const [session] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
    const post = (text: string) => request.post(`${V2}/sessions/${session.id}/entries`, { headers: { Origin: SITE_ORIGIN, "X-Client-Id": device(), "X-Forwarded-For": `198.51.100.${w % 200}` }, data: { type: "text", name: "Maria Lopez", hood: "Midwood", text, tags: ["Green space", "Heat"] } });
    await post(`More shade on Avenue J, please. ${w}`);

    await page.setViewportSize({ width: w, height: h });
    await page.goto(URL);
    await expect(page.locator("iframe")).toHaveCount(0);
    const list = page.locator("#voice-list"), form = page.locator("#voice-composer");
    await expect(list.locator(".voice-card").first()).toBeVisible();
    // Nothing on the page scrolls on its own, and nothing is wider than the screen.
    const inner = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((n) => n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY) && n.tagName !== "TEXTAREA").map((n) => n.className));
    expect(inner).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    // Write. The consent box is required; the words arrive as text.
    const words = `The library bench is our living room <b>${run}</b>`;
    await form.getByLabel("What have you noticed?").fill(words);
    await form.getByLabel("Your name (optional)").fill("Ada");
    await form.getByRole("button", { name: "Streets" }).click();
    await form.getByRole("button", { name: "Add to the conversation" }).click();
    expect(await form.locator("[type=checkbox]").evaluate((i: HTMLInputElement) => i.validity.valueMissing)).toBe(true);
    await form.locator("[type=checkbox]").check();
    await form.getByRole("button", { name: "Add to the conversation" }).click();
    const mine = list.locator(".voice-card", { hasText: words });
    await expect(mine).toBeVisible();
    await expect(form.getByLabel("What have you noticed?")).toHaveValue("");

    // Back it from the poll; the card agrees, and so does the server.
    if (await page.locator("#poll-all").isVisible()) await page.locator("#poll-all").click();
    await page.locator("#poll-list button", { hasText: words }).click();
    await expect(mine.locator(".voice-back")).toHaveAttribute("aria-pressed", "true");
    await expect(mine.locator(".voice-back b")).toHaveText("1");
    const stored = async () => (await (await request.get(`${V2}/sessions/${session.id}/entries`)).json()).find((e: { text: string }) => e.text === words);
    await expect.poll(async () => (await stored()).likes).toBe(1);

    // A reply being typed survives a refresh that brings someone else's voice.
    await mine.getByRole("button", { name: "Reply" }).click();
    await mine.getByRole("textbox", { name: /Your reply to/ }).fill("See you there");
    await post(`A second voice ${run}`);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(list.locator(".voice-card", { hasText: `A second voice ${run}` })).toBeVisible();
    await expect(mine.getByRole("textbox", { name: /Your reply to/ })).toHaveValue("See you there");
    await mine.getByRole("button", { name: "Send reply" }).click();
    await expect(mine.locator(".voice-answer")).toContainText("See you there");
    await expect(mine.locator("form")).toHaveCount(0);

    // Withdraw.
    await mine.locator(".voice-back").click();
    await expect.poll(async () => (await stored()).likes).toBe(0);
    await page.reload();
    await expect(mine.locator(".voice-answer")).toContainText("See you there");
    expect(errors).toEqual([]);
    if (SHOTS) { await page.addStyleTag({ content: ".site-head,header{position:static!important}" }); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/as-${w}.png`, fullPage: true }); }
  });
}

test("a voice note is recorded, sent and playable by others", async ({ page, request }) => {
  await page.goto("/#/join");
  const form = page.locator("#voice-composer");
  await expect(form.locator("#voice-text")).toBeFocused();
  await form.getByRole("button", { name: "Record", exact: true }).click();
  await form.getByRole("button", { name: "Start recording" }).click();
  await page.waitForTimeout(1300);
  await form.getByRole("button", { name: "Stop recording" }).click();
  await expect(form.getByLabel("Listen to your voice note")).toBeVisible();
  const words = `About the crossing ${Date.now()}`;
  await form.getByLabel("A short summary, for people who read").fill(words);
  await form.locator("[type=checkbox]").check();
  if (SHOTS) await form.screenshot({ path: `${SHOTS}/as-record.png` });
  await form.getByRole("button", { name: "Add to the conversation" }).click();
  const player = page.locator(".voice-card", { hasText: words }).locator("audio");
  await expect(player).toBeVisible();
  const got = await request.get((await player.getAttribute("src"))!);
  expect(got.status()).toBe(200);
  expect((await got.body()).length).toBeGreaterThan(500);
});

test("a field note carries its words into the composer", async ({ page }) => {
  await page.goto(`/#/sessions/${MIDWOOD}/fieldnotes`);
  const note = page.locator("#field-note");
  await note.getByRole("button", { name: "Avenue J" }).click();
  await note.getByLabel("Your observation").fill("Room for two benches");
  await note.getByRole("button", { name: "Share in the Assembly" }).click();
  await expect(page.locator("#voice-text")).toHaveValue("Avenue J — Room for two benches");
});
