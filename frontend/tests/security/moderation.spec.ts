import { expect, test, type APIRequestContext } from "@playwright/test";
import { V2, SITE_ORIGIN, requireWritableAPI, device, ownNetwork } from "./env";

// Super-admin moderation (spec 008, constitution IV moderation exception). Removing hides
// content: the public sees a notice instead of a comment or reply, and nothing of a removed
// session or upload. The original stays private to the super admin and can be restored.
// Voice-note audio is erased for good. Only the super admin can do any of this.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";
const NOTICE = "Removed by the committee for breaking the community guidelines.";
const net = () => `192.0.2.${Math.floor(Math.random() * 250) + 1}`;

async function adminToken(request: APIRequestContext, ip: string) {
  const h = { Origin: SITE_ORIGIN, "X-Forwarded-For": ip };
  await request.post(`${V2}/auth/activations`, { headers: h, data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
  const res = await request.post(`${V2}/auth/tokens`, { headers: h, data: { email: ADMIN, password: PASSWORD } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).token as string;
}

async function seed(request: APIRequestContext, auth: Record<string, string>) {
  const stamp = Date.now().toString(36);
  const code = ("MOD" + stamp).toUpperCase().slice(0, 12);
  const session = await (await request.post(`${V2}/sessions`, { headers: auth, data: { code, title: `Moderation ${stamp}`, date: "2027-05-01", place: "Library", neighborhood: "Midwood", desc: "Test", mapLatitude: 40.62, mapLongitude: -73.96 } })).json();
  const visitor = { Origin: SITE_ORIGIN, "X-Client-Id": device(), "X-Forwarded-For": net() };
  const rec = await (await request.post(`${V2}/recordings`, { headers: { ...visitor, "Content-Type": "audio/ogg" }, data: Buffer.concat([Buffer.from("OggS"), Buffer.alloc(64)]) })).json();
  const secret = `hateful words ${stamp}`;
  const entry = await (await request.post(`${V2}/sessions/${session.id}/entries`, { headers: visitor, data: { type: "voice", name: "Troll", hood: "Somewhere", text: secret, tags: ["x"], mediaId: rec.id, duration: 4 } })).json();
  const reply = await (await request.post(`${V2}/entries/${entry.id}/replies`, { headers: visitor, data: { name: "Neighbor", text: `reply ${stamp}` } })).json();
  const material = await (await request.post(`${V2}/sessions/${session.id}/materials`, { headers: auth, multipart: { material: JSON.stringify({ title: `Flyer ${stamp}`, category: "other", fileName: "flyer.pdf" }), file: { name: "flyer.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7") } } })).json();
  return { session, entry, reply, material, rec, secret, stamp, visitor };
}

test.beforeEach(async ({ request }) => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const cfg = await (await request.get(`${V2}/auth/config`)).json();
  test.skip(!cfg.enabled, "board sign-in is not configured on this API");
});

test("only the super admin can moderate, and removals hide content everywhere the public reads", async ({ request }) => {
  const ip = net();
  const auth = { Origin: SITE_ORIGIN, "X-Forwarded-For": ip, Authorization: `Bearer ${await adminToken(request, ip)}` };
  const { session, entry, reply, material, rec, secret, visitor } = await seed(request, auth);
  expect(entry.mediaId).toBe(rec.id);
  const remove = (h: Record<string, string>, kind: string, id: string, reason = "Hateful, harassing or threatening") =>
    request.post(`${V2}/moderation/removals`, { headers: h, data: { kind, id, reason } });

  // Nobody else: anonymous visitors and ordinary board members are refused.
  expect((await remove({ Origin: SITE_ORIGIN }, "entry", entry.id)).status()).toBe(401);
  expect((await request.get(`${V2}/moderation/items`)).status()).toBe(401);
  const member = `board-${Date.now()}@example.org`;
  const inv = await (await request.post(`${V2}/members/invitations`, { headers: auth, data: { email: member } })).json();
  const mip = net();
  await request.post(`${V2}/auth/activations`, { headers: { Origin: SITE_ORIGIN, "X-Forwarded-For": mip }, data: { email: member, token: inv.invitation, password: "cortelyou benches at dusk" } });
  const mtoken = (await (await request.post(`${V2}/auth/tokens`, { headers: { Origin: SITE_ORIGIN, "X-Forwarded-For": mip }, data: { email: member, password: "cortelyou benches at dusk" } })).json()).token;
  const board = { Origin: SITE_ORIGIN, "X-Forwarded-For": mip, Authorization: `Bearer ${mtoken}` };
  expect((await remove(board, "entry", entry.id)).status()).toBe(403);
  expect((await request.patch(`${V2}/sessions/${session.id}`, { headers: board, data: { title: "Hijacked" } })).status()).toBe(403);
  expect((await request.get(`${V2}/moderation/items`, { headers: board })).status()).toBe(403);

  // A reason is required; the kind must be known.
  expect((await remove(auth, "entry", entry.id, " ")).status()).toBe(400);
  expect((await remove(auth, "journal", entry.id)).status()).toBe(400);

  // Remove the comment: the notice replaces it, its audio is erased, replies stay readable.
  expect((await remove(auth, "entry", entry.id)).status()).toBe(200);
  expect((await remove(auth, "entry", entry.id)).status()).toBe(409);
  const pub = (await (await request.get(`${V2}/sessions/${session.id}/entries`)).json()).find((e: { id: string }) => e.id === entry.id);
  expect(pub).toMatchObject({ text: NOTICE, name: "Committee", hood: "", removed: true, tags: [], type: "text" });
  expect(pub.mediaId ?? "").toBe("");
  expect((await request.get(`${V2}/recordings/${rec.id}`)).status()).toBe(404);
  const replies = await (await request.get(`${V2}/entries/${entry.id}/replies`)).json();
  expect(replies.map((r: { id: string }) => r.id)).toContain(reply.id);
  expect((await request.post(`${V2}/entries/${entry.id}/replies`, { headers: visitor, data: { name: "x", text: "more" } })).status()).toBe(404);
  for (const path of ["/snapshot", "/exports/archive"]) {
    expect(await (await request.get(`${V2}${path}`)).text(), path).not.toContain(secret);
  }

  // The super admin still sees the original, with who removed it and why.
  const items = await (await request.get(`${V2}/moderation/items`, { headers: auth })).json();
  const mine = items.find((i: { kind: string; id: string }) => i.kind === "entry" && i.id === entry.id);
  expect(mine).toMatchObject({ text: secret, author: "Troll", removed: true, removedBy: ADMIN, reason: "Hateful, harassing or threatening", sessionCode: session.code });

  // Restore brings the text back, never the erased audio.
  expect((await request.post(`${V2}/moderation/restorations`, { headers: auth, data: { kind: "entry", id: entry.id } })).status()).toBe(200);
  const back = (await (await request.get(`${V2}/sessions/${session.id}/entries`)).json()).find((e: { id: string }) => e.id === entry.id);
  expect(back).toMatchObject({ text: secret, name: "Troll" });
  expect(back.removed ?? false).toBe(false);
  expect(back.mediaId ?? "").toBe("");

  // Replies and uploads.
  expect((await remove(auth, "reply", reply.id, "Spam or advertising")).status()).toBe(200);
  const r2 = (await (await request.get(`${V2}/entries/${entry.id}/replies`)).json()).find((r: { id: string }) => r.id === reply.id);
  expect(r2).toMatchObject({ text: NOTICE, name: "Committee", removed: true });
  expect((await remove(auth, "material", material.id, "Off-topic or duplicate")).status()).toBe(200);
  const mats = await (await request.get(`${V2}/sessions/${session.id}/materials`)).json();
  expect(mats.map((m: { id: string }) => m.id)).not.toContain(material.id);

  // Edit the session: overwritten and logged; bad input refused.
  const edited = await request.patch(`${V2}/sessions/${session.id}`, { headers: auth, data: { title: "Avenue J walk", place: "Midwood Library", mapLatitude: 40.6259, mapLongitude: -73.9603 } });
  expect(edited.status(), await edited.text()).toBe(200);
  expect(await edited.json()).toMatchObject({ title: "Avenue J walk", place: "Midwood Library", mapLatitude: 40.6259 });
  expect((await request.patch(`${V2}/sessions/${session.id}`, { headers: auth, data: { title: "  " } })).status()).toBe(400);
  expect((await request.patch(`${V2}/sessions/${session.id}`, { headers: auth, data: { owner: "me" } })).status()).toBe(400);

  // Remove the whole session: gone from every public read and closed to new posts, then restored.
  expect((await remove(auth, "session", session.id, "Off-topic or duplicate")).status()).toBe(200);
  expect(await (await request.get(`${V2}/sessions?code=${session.code}`)).json()).toEqual([]);
  expect((await request.get(`${V2}/sessions/${session.id}`)).status()).toBe(404);
  expect((await request.post(`${V2}/sessions/${session.id}/entries`, { headers: visitor, data: { type: "text", text: "hi" } })).status()).toBe(404);
  expect(await (await request.get(`${V2}/snapshot`)).text()).not.toContain(session.id);
  expect((await request.post(`${V2}/moderation/restorations`, { headers: auth, data: { kind: "session", id: session.id } })).status()).toBe(200);
  expect((await (await request.get(`${V2}/sessions?code=${session.code}`)).json())[0]).toMatchObject({ title: "Avenue J walk" });

  // Every action is in the permanent log, newest first.
  const log = await (await request.get(`${V2}/moderation/actions?limit=20`, { headers: auth })).json();
  const ours = log.filter((a: { targetId: string }) => [session.id, entry.id, reply.id, material.id].includes(a.targetId)).map((a: { action: string; kind: string }) => `${a.action} ${a.kind}`);
  expect(ours).toEqual(["restore session", "remove session", "edit session", "remove material", "remove reply", "restore entry", "remove entry"]);
  expect(log.find((a: { kind: string; targetId: string }) => a.kind === "entry" && a.targetId === entry.id && a.detail)?.detail).toBe("voice-note audio erased");
});

test("the Administration dialog lists content and removes and restores it with a reason", async ({ page, request }) => {
  const ip = net();
  const auth = { Origin: SITE_ORIGIN, "X-Forwarded-For": ip, Authorization: `Bearer ${await adminToken(request, ip)}` };
  const { entry, secret, stamp } = await seed(request, auth);
  await request.post(`${V2}/sessions/${entry.sessionId}/entries`, { headers: { Origin: SITE_ORIGIN, "X-Client-Id": device() }, data: { type: "text", name: '<img src=x onerror="window.__xss=3">', text: `xss ${stamp}` } });

  await ownNetwork(page);
  await page.goto("/#/sessions");
  await page.getByRole("button", { name: "Committee sign-in" }).click();
  const desk = page.getByRole("dialog", { name: "Committee sign-in" });
  await desk.getByLabel("Committee email").fill(ADMIN);
  await desk.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await desk.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: /^Administration/ }).click();
  const admin = page.getByRole("dialog", { name: "Administration" });
  await admin.getByRole("tab", { name: "Moderation" }).click();
  const panel = admin.getByRole("tabpanel");
  await panel.getByLabel("Search").fill(stamp);
  await expect(panel).toContainText('<img src=x onerror="window.__xss=3">');

  const row = panel.locator(".mod-row[data-kind=entry]", { hasText: secret });
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await row.getByLabel("Reason").selectOption("Spam or advertising");
  await row.getByLabel("Note").fill("posted five times");
  await row.getByRole("button", { name: "Remove from the site" }).click();
  const removed = panel.locator(".mod-row[data-kind=entry][data-removed=true]", { hasText: secret });
  await expect(removed).toContainText(`Removed by ${ADMIN}`);
  await expect(removed).toContainText("Reason: Spam or advertising: posted five times");
  await panel.getByLabel("Status").selectOption("shown");
  await expect(panel.locator(".mod-row[data-kind=entry]", { hasText: secret })).toHaveCount(0);
  await panel.getByLabel("Status").selectOption("removed");
  await panel.locator(".mod-row[data-kind=entry]", { hasText: secret }).getByRole("button", { name: "Restore" }).click();
  await expect(panel.locator(".mod-row[data-kind=entry]", { hasText: secret })).toHaveCount(0);
  await panel.getByLabel("Status").selectOption("all");
  await expect(panel.locator(".mod-row[data-kind=entry]:not([data-removed])", { hasText: secret })).toHaveCount(1);
  await panel.locator(".mod-log summary").click();
  await expect(panel.locator(".mod-log")).toContainText("Spam or advertising: posted five times");

  // Edit a session from the list, using the same form as Create New Session.
  await panel.getByLabel("Show").selectOption("session");
  const srow = panel.locator(".mod-row").first();
  await srow.getByRole("button", { name: "Edit session" }).click();
  const edit = page.getByRole("dialog", { name: "Edit session" });
  await expect(edit.getByLabel("Session title")).toHaveValue(/Moderation /);
  await expect(edit.locator(".pin-status")).toContainText("Current pin");
  await edit.getByLabel("Session title").fill(`Edited ${stamp}`);
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await expect(panel.locator(".mod-row", { hasText: `Edited ${stamp}` }).first()).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});
