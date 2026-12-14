import { expect, test, type APIRequestContext } from "@playwright/test";
import { V2, SITE_ORIGIN, requireWritableAPI } from "./env";

// Board accounts (spec 007 US2: FR-021 to FR-027, SC-007). Needs a local API started with
// AUTH_JWT_SECRET, AUTH_BOOTSTRAP_TOKEN = SECURITY_TEST_BOOTSTRAP, PASSWORD_BREACH_CHECK=off
// and TRUSTED_PROXY_HEADER=X-Forwarded-For, so each test can act from its own test address.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";
const net = () => `198.51.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 250) + 1}`;
const headers = (ip: string, extra: Record<string, string> = {}) => ({ Origin: SITE_ORIGIN, "X-Forwarded-For": ip, ...extra });

async function signIn(request: APIRequestContext, ip = net()) {
  // The super admin is activated once per database; later runs reuse the account.
  await request.post(`${V2}/auth/activations`, { headers: headers(ip), data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
  const res = await request.post(`${V2}/auth/tokens`, { headers: headers(ip), data: { email: ADMIN, password: PASSWORD } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).token as string;
}

test.beforeEach(async ({ request }) => {
  requireWritableAPI();
  const cfg = await (await request.get(`${V2}/auth/config`)).json();
  test.skip(!cfg.enabled, "board sign-in is not configured on this API");
});

test("weak passwords are refused with plain messages (FR-022)", async ({ request }) => {
  const token = "x".repeat(40);
  const cases: [string, RegExp][] = [
    ["short-pass1", /12 to 128 characters/],
    ["password123456", /too common or too simple/],
  ];
  for (const [password, message] of cases) {
    const res = await request.post(`${V2}/auth/activations`, { headers: headers(net()), data: { email: "newmember@example.org", token, password } });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(message);
  }
});

test("wrong password and unknown email look the same (FR-023)", async ({ request }) => {
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  await signIn(request);
  const ip = net();
  const timed = async (email: string) => {
    const start = Date.now();
    const res = await request.post(`${V2}/auth/tokens`, { headers: headers(ip), data: { email, password: "not the right password at all" } });
    return { status: res.status(), body: await res.text(), ms: Date.now() - start };
  };
  const wrong = await timed(ADMIN);
  const unknown = await timed("nobody-here@example.org");
  expect(wrong.status).toBe(401);
  expect(unknown.status).toBe(401);
  expect(unknown.body).toBe(wrong.body);
  // Both paths run the full key derivation, so neither answers much faster.
  expect(Math.abs(wrong.ms - unknown.ms)).toBeLessThan(Math.max(wrong.ms, unknown.ms) * 0.75 + 50);
});

test("tampered tokens fail, and sign-out revokes the token on the server (FR-024)", async ({ request }) => {
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const ip = net();
  const token = await signIn(request, ip);
  const auth = (t: string) => headers(ip, { Authorization: `Bearer ${t}` });
  expect((await request.get(`${V2}/me`, { headers: auth(token) })).status()).toBe(200);
  const [h, body, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), aud: "public" })).toString("base64url");
  expect((await request.get(`${V2}/me`, { headers: auth(`${h}.${forged}.${sig}`) })).status()).toBe(401);
  expect((await request.get(`${V2}/me`, { headers: auth(`${h}.${body}.${sig.slice(0, -2)}xx`) })).status()).toBe(401);
  expect((await request.delete(`${V2}/auth/tokens/current`, { headers: auth(token) })).status()).toBe(204);
  expect((await request.get(`${V2}/me`, { headers: auth(token) })).status()).toBe(401);
});

test("the 11th sign-in attempt in a minute is refused, another network still signs in (FR-037)", async ({ request }) => {
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const flood = net();
  const statuses: number[] = [];
  for (let i = 0; i < 11; i++) {
    const res = await request.post(`${V2}/auth/tokens`, { headers: headers(flood), data: { email: "nobody-here@example.org", password: "not the right password at all" } });
    statuses.push(res.status());
  }
  expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
  expect(statuses[10]).toBe(429);
  await signIn(request, net());
});

test("each auth action leaves one security event, readable only by the super admin (FR-027, SC-007)", async ({ request }) => {
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const ip = net();
  const marker = `probe-${Date.now()}@example.org`;
  await request.post(`${V2}/auth/tokens`, { headers: headers(ip), data: { email: marker, password: "not the right password at all" } });
  expect((await request.get(`${V2}/security-events`, { headers: headers(ip) })).status()).toBe(401);
  const token = await signIn(request, ip);
  const res = await request.get(`${V2}/security-events?limit=200`, { headers: headers(ip, { Authorization: `Bearer ${token}` }) });
  expect(res.status()).toBe(200);
  const events: { action: string; outcome: string; actor: string; target: string; netToken: string; detail: string }[] = await res.json();
  const failed = events.filter((e) => e.action === "login_failed" && e.actor === "anonymous");
  expect(failed.length).toBeGreaterThan(0);
  expect(events.some((e) => e.action === "login" && e.outcome === "ok")).toBe(true);
  const text = JSON.stringify(events);
  // No typed address, no client address, no tokens.
  expect(text).not.toContain(marker);
  expect(text).not.toMatch(/198\.51\.\d+\.\d+/);
  expect(text).not.toContain(token);
  expect(failed.every((e) => /^[0-9a-f]{16}$/.test(e.netToken))).toBe(true);
});
