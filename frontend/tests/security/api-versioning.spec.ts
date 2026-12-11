import { expect, test } from "@playwright/test";
import { API, MIDWOOD, V2, device, requireWritableAPI } from "./env";

// Spec 007 FR-051 to FR-056: resource-oriented URLs and versioned breaking changes.

test("the version index names v2 as current and v1 as deprecated", async ({ request }) => {
  const res = await request.get(`${API}/api/versions`);
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.current).toBe("v2");
  expect(body.versions.find((v: { version: string }) => v.version === "v1").status).toBe("deprecated");
});

test("v1 still answers but announces its retirement", async ({ request }) => {
  const res = await request.get(`${API}/api/v1/sessions`);
  expect(res.ok()).toBeTruthy();
  const h = res.headers();
  expect(h["api-version"]).toBe("1");
  expect(h["deprecation"]).toMatch(/^@\d+$/);
  expect(h["sunset"]).toContain("2027");
  expect(h["link"]).toContain('</api/v2>; rel="successor-version"');
});

test("v2 finds a session by code through a collection filter, then by id", async ({ request }) => {
  const list = await request.get(`${V2}/sessions?code=${MIDWOOD}`);
  expect(list.headers()["api-version"]).toBe("2");
  const [session] = await list.json();
  expect(session.code).toBe(MIDWOOD);
  const one = await request.get(`${V2}/sessions/${session.id}`);
  expect((await one.json()).code).toBe(MIDWOOD);
  const none = await request.get(`${V2}/sessions?code=NOPE999`);
  expect(await none.json()).toEqual([]);
  expect((await request.get(`${V2}/sessions/00000000-0000-0000-0000-000000000000`)).status()).toBe(404);
});

test("entries and replies are nested under their parents", async ({ request }) => {
  requireWritableAPI();
  const [session] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
  const headers = { "X-Client-Id": device() };
  const created = await request.post(`${V2}/sessions/${session.id}/entries`, {
    headers, data: { type: "text", name: "Versioning test", hood: "Midwood", text: "Nested entry", tags: [] },
  });
  expect(created.status()).toBe(201);
  const entry = await created.json();
  expect(entry.sessionId).toBe(session.id);
  const list = await (await request.get(`${V2}/sessions/${session.id}/entries`)).json();
  expect(list.some((e: { id: string }) => e.id === entry.id)).toBeTruthy();

  const reply = await request.post(`${V2}/entries/${entry.id}/replies`, { headers, data: { name: "R", text: "Reply" } });
  expect(reply.status()).toBe(201);
  const replies = await (await request.get(`${V2}/entries/${entry.id}/replies`)).json();
  expect(replies).toHaveLength(1);
});

test("a body may not contradict the parent named in the URL", async ({ request }) => {
  requireWritableAPI();
  const [session] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
  const res = await request.post(`${V2}/sessions/${session.id}/entries`, {
    headers: { "X-Client-Id": device() },
    data: { sessionId: "another-session", type: "text", name: "x", hood: "", text: "x", tags: [] },
  });
  expect(res.status()).toBe(400);
});

test("exports are one resource with negotiated formats", async ({ request }) => {
  const json = await request.get(`${V2}/exports/archive`);
  expect(json.headers()["content-type"]).toContain("application/json");
  const csv = await request.get(`${V2}/exports/archive?format=csv`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect((await request.get(`${V2}/exports/archive`, { headers: { Accept: "text/csv" } })).headers()["content-type"]).toContain("text/csv");
});

test("board routes never take an email address in the path", async ({ request }) => {
  const res = await request.delete(`${V2}/members/someone@example.com`);
  expect([400, 401]).toContain(res.status());
});
