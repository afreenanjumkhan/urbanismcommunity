import { expect, test } from "@playwright/test";
import { MIDWOOD, SITE_ORIGIN, V2, device, requireWritableAPI } from "./env";

async function midwood(request: import("@playwright/test").APIRequestContext) {
  const [s] = await (await request.get(`${V2}/sessions?code=${MIDWOOD}`)).json();
  return s as { id: string };
}

test("API answers carry the security headers (FR-006, FR-007)", async ({ request }) => {
  const h = (await request.get(`${V2}/snapshot`)).headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["content-security-policy"]).toContain("default-src 'none'");
  expect(h["cache-control"]).toBe("no-store");
  expect(h["server"]).toBeUndefined();
  for (const [k, v] of Object.entries(h)) {
    if (k === "set-cookie") expect(v).toMatch(/Secure.*HttpOnly|HttpOnly.*Secure/);
  }
});

test("CORS: a foreign site cannot read API answers (FR-018)", async ({ request }) => {
  const pre = await request.fetch(`${V2}/sessions`, {
    method: "OPTIONS",
    headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" },
  });
  expect(pre.headers()["access-control-allow-origin"]).toBeUndefined();
  const ok = await request.fetch(`${V2}/sessions`, {
    method: "OPTIONS",
    headers: { Origin: SITE_ORIGIN, "Access-Control-Request-Method": "POST" },
  });
  expect(ok.headers()["access-control-allow-origin"]).toBe(SITE_ORIGIN);
});

test("CSRF: writes from a foreign origin are refused (FR-014)", async ({ request }) => {
  const s = await midwood(request);
  const res = await request.post(`${V2}/sessions/${s.id}/entries`, {
    headers: { Origin: "https://evil.example", "X-Client-Id": device() },
    data: { type: "text", name: "x", hood: "", text: "forged", tags: [] },
  });
  expect(res.status()).toBe(403);
});

const SQL = [
  "' OR '1'='1", "'; DROP TABLE entries; --", "\" OR 1=1 --", "1; SELECT pg_sleep(5)", "' UNION SELECT email,password_hash FROM accounts --",
  "%27%20OR%201=1", "\\'; DELETE FROM sessions; --", "') OR ('a'='a", "admin'--", "1' AND SLEEP(5)#",
  "' OR ''='", "'||(SELECT version())||'", "$1", "$$ OR 1=1 $$", "'; COPY accounts TO '/tmp/x'; --",
  "\u0000' OR 1=1", "' OR 1=1 LIMIT 1 --", "1)) OR ((1=1", "';SHUTDOWN;--", "' AND 1=CAST((SELECT current_user) AS int)--",
  "'; INSERT INTO accounts VALUES('x'); --", "x' AND extractvalue(1,concat(0x7e,version()))--", "' GROUP BY 1--", "' ORDER BY 99--", "'+(SELECT 1)+'",
  "1 OR 1=1", "' OR 'x'='x' /*", "*/ OR 1=1 /*", "%' OR '%'='", "';--",
];

test("SQL injection: payloads are stored or refused as data, never run (FR-015, SC-004)", async ({ request }) => {
  requireWritableAPI();
  const s = await midwood(request);
  const before = (await (await request.get(`${V2}/sessions/${s.id}/entries`)).json()).length;
  let stored = 0;
  for (const p of SQL) {
    const headers = { "X-Client-Id": device() };
    const res = await request.post(`${V2}/sessions/${s.id}/entries`, { headers, data: { type: "text", name: p.slice(0, 60), hood: p.slice(0, 60), text: p, tags: [] } });
    expect([201, 400]).toContain(res.status());
    if (res.status() === 201) {
      stored++;
      expect((await res.json()).text).toBe(p.replace(/\u0000/g, "").trim());
    }
    expect([200, 400, 404]).toContain((await request.get(`${V2}/sessions?code=${encodeURIComponent(p)}`)).status());
    expect([400, 404]).toContain((await request.get(`${V2}/entries/${encodeURIComponent(p)}/replies`)).status());
  }
  const after = (await (await request.get(`${V2}/sessions/${s.id}/entries`)).json()).length;
  expect(after).toBe(before + stored);
  expect((await request.get(`${V2}/sessions?code=${MIDWOOD}`)).ok()).toBeTruthy();
});

test("IDOR: one device cannot undo another device's backing (FR-034)", async ({ request }) => {
  requireWritableAPI();
  const s = await midwood(request);
  const a = { "X-Client-Id": device() }, b = { "X-Client-Id": device() };
  const entry = await (await request.post(`${V2}/sessions/${s.id}/entries`, { headers: a, data: { type: "text", name: "A", hood: "", text: "Back me", tags: [] } })).json();
  expect((await request.put(`${V2}/entries/${entry.id}/likes/me`, { headers: a })).status()).toBe(204);
  expect((await request.delete(`${V2}/entries/${entry.id}/likes/me`, { headers: b })).status()).toBe(204);
  const list = await (await request.get(`${V2}/sessions/${s.id}/entries`)).json();
  expect(list.find((e: { id: string }) => e.id === entry.id).likes).toBe(1);
  const snapA = await (await request.get(`${V2}/snapshot`, { headers: a })).json();
  const snapB = await (await request.get(`${V2}/snapshot`, { headers: b })).json();
  expect(snapA.liked).toContain(entry.id);
  expect(snapB.liked).not.toContain(entry.id);
});

test("uploads: HTML disguised as audio is refused (FR-017)", async ({ request }) => {
  requireWritableAPI();
  const res = await request.post(`${V2}/recordings`, {
    headers: { "Content-Type": "audio/webm", "X-Client-Id": device() },
    data: Buffer.from("<html><script>alert(document.domain)</script></html>"),
  });
  expect(res.status()).toBe(400);
  const ok = await request.post(`${V2}/recordings`, {
    headers: { "Content-Type": "audio/ogg", "X-Client-Id": device() },
    data: Buffer.concat([Buffer.from("OggS"), Buffer.alloc(64)]),
  });
  expect(ok.status()).toBe(201);
  expect(ok.headers()["location"]).toMatch(/^\/api\/v2\/recordings\/r_[0-9a-f]{16}$/);
  const play = await request.get(`${V2}/recordings/${(await ok.json()).id}`);
  expect(play.headers()["x-content-type-options"]).toBe("nosniff");
  expect(play.headers()["content-disposition"]).toContain("inline");
});

test("rate limits: one device is slowed, the room is not (FR-037, SC-005)", async ({ request }) => {
  const flooder = { "X-Client-Id": device() };
  let limited = 0;
  for (let i = 0; i < 130; i++) {
    const r = await request.get(`${V2}/journal-posts`, { headers: flooder });
    if (r.status() === 429) {
      limited++;
      expect(Number(r.headers()["retry-after"])).toBeGreaterThan(0);
    }
  }
  expect(limited).toBeGreaterThanOrEqual(10);
  for (let i = 0; i < 20; i++) {
    expect((await request.get(`${V2}/journal-posts`, { headers: { "X-Client-Id": device() } })).status()).toBe(200);
  }
});

test("errors are generic and never leak internals (FR-020)", async ({ request }) => {
  const res = await request.post(`${V2}/sessions/x/entries`, { headers: { "X-Client-Id": device() }, data: "{not json" });
  const body = await res.text();
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(body).not.toMatch(/pgx|SQLSTATE|goroutine|\.go:\d+|panic/);
});
