import { test } from "@playwright/test";

export const API = (process.env.API_URL ?? "http://127.0.0.1:58150").replace(/\/$/, "");
export const V2 = `${API}/api/v2`;
export const SITE_ORIGIN = new URL(process.env.SITE_URL ?? "http://127.0.0.1:5175").origin;

const local = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API);

/** Skips a test that writes records unless the API is local or writes are allowed. */
export function requireWritableAPI() {
  test.skip(!local && process.env.SECURITY_TEST_ALLOW_WRITES !== "1", "writes are only allowed against a local API");
}

/** A fresh anonymous device id, as the website generates one per browser. */
export const device = () => "sec" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

export const MIDWOOD = "FN4A2F37D";
