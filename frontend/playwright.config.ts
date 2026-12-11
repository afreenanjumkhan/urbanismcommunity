import { defineConfig } from "@playwright/test";

// Security suite (spec 007 FR-048, FR-049). It runs against a local stack, never production:
//   SITE_URL  website under test (default: the Vite preview on 5175)
//   API_URL   API under test (default: the local test server on 58150)
// Tests that write records refuse to run against non-local APIs unless
// SECURITY_TEST_ALLOW_WRITES=1, so the public record is never polluted.
export default defineConfig({
  testDir: "tests/security",
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: process.env.SITE_URL ?? "http://127.0.0.1:5175",
    channel: process.env.PW_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
  },
});
