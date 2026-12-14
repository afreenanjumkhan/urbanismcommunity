import { expect, test } from "@playwright/test";
import { V2, SITE_ORIGIN, requireWritableAPI, ownNetwork } from "./env";

// Super-admin Administration dialog (spec 007 US2, US8): members, invitations, requests and the
// security log in one place on the committee desk. Same local-only setup as auth.spec.ts.
const ADMIN = process.env.SECURITY_TEST_ADMIN_EMAIL ?? "";
const BOOTSTRAP = process.env.SECURITY_TEST_BOOTSTRAP ?? "";
const PASSWORD = "lantern orchard cobble wren";

test.beforeEach(async ({ request }) => {
  requireWritableAPI();
  test.skip(!ADMIN || !BOOTSTRAP, "needs SECURITY_TEST_ADMIN_EMAIL and SECURITY_TEST_BOOTSTRAP");
  const cfg = await (await request.get(`${V2}/auth/config`)).json();
  test.skip(!cfg.enabled, "board sign-in is not configured on this API");
  // Activation is one-time; a repeat is refused, which is fine here.
  await request.post(`${V2}/auth/activations`, { headers: { Origin: SITE_ORIGIN }, data: { email: ADMIN, token: BOOTSTRAP, password: PASSWORD } });
});

test("the super admin invites and lists board members and reviews requests in the Administration dialog", async ({ page }) => {
  await ownNetwork(page);
  const invitee = `board-${Date.now()}@example.org`;
  await page.goto("/#/sessions");
  await page.getByRole("button", { name: "Committee sign-in" }).click();
  const desk = page.getByRole("dialog", { name: "Committee sign-in" });
  await desk.getByLabel("Committee email").fill(ADMIN);
  await desk.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await desk.getByRole("button", { name: "Sign in" }).click();

  await page.getByRole("button", { name: /^Administration/ }).click();
  const admin = page.getByRole("dialog", { name: "Administration" });
  // It opens on Requests when some are waiting, otherwise on Members.
  await expect(admin.getByRole("tab", { selected: true })).toHaveText(/Members|Requests/);
  await admin.getByRole("tab", { name: "Members" }).click();
  await expect(admin.getByRole("tab", { name: "Members" })).toHaveAttribute("aria-selected", "true");
  await expect(admin).toContainText(ADMIN);
  await expect(admin).toContainText("Super admin");

  await admin.getByRole("tab", { name: "Invite" }).click();
  await admin.getByLabel("Board member email").fill(invitee);
  await admin.getByRole("button", { name: "Create invitation" }).click();
  await expect(admin.locator(".invite-result code")).not.toBeEmpty();

  await admin.getByRole("tab", { name: "Members" }).click();
  const row = admin.locator("tr", { hasText: invitee });
  await expect(row).toContainText("Invited or revoked");

  await admin.getByRole("tab", { name: "Requests" }).click();
  await expect(admin.getByRole("tabpanel")).toContainText(/No requests waiting|unconfirmed email/);
  await admin.getByRole("tab", { name: "Security log" }).click();
  await expect(admin.getByRole("tabpanel")).toContainText("Signed in");
});
