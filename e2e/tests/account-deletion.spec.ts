import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "../fixtures/guard";
import { e2ePassword, ACCOUNTS } from "../fixtures/accounts";
import { signIn } from "../helpers/login";

/**
 * V2 Phase 7 (md files/V2-phase7-account-deletion-prd.md): close an account, find it hidden,
 * sign in again and keep it. Token sessions use Abena, who owns "Kumasi Kente Weavers"; cookie
 * sessions use Esi, a customer with no listing. Both end as they began. The backend runs on
 * MAIL_MAILER=log, so the emailed code is read from its log.
 */
const MAIL_LOG = process.env.E2E_BACKEND_LOG ?? resolve(process.cwd(), "../directory-backend/storage/logs/laravel.log");

/** The code in the newest deletion email to `email`. */
function mailedCode(email: string): string | null {
  const log = readFileSync(MAIL_LOG, "utf8");
  const start = log.lastIndexOf(`To: ${email}`);
  const message = start === -1 ? "" : log.slice(start);
  return message.match(/letter-spacing:\s*6px;?"?>\s*(\d{6})/)?.[1] ?? null;
}

async function submitSignIn(page: Page, email: string): Promise<void> {
  await page.goto("/auth/login");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Enter your email").fill(email);
  await page.getByPlaceholder("Enter your password").fill(e2ePassword());
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("a person closes their account, changes their mind and gets everything back", async ({ page, guard }, testInfo) => {
  test.setTimeout(120_000);
  const cookieMode = testInfo.project.metadata.authMode === "cookie";
  const account = cookieMode ? "customer" : "vendorTwo";
  const { email } = ACCOUNTS[account];
  const listing = cookieMode ? null : "/businesses/kumasi-kente-weavers";
  if (!cookieMode) guard.allow(404, /\/api\/session\//);

  if (listing) {
    await page.goto(listing);
    await expect(page.getByRole("heading", { name: "Kumasi Kente Weavers" })).toBeVisible();
  }

  await signIn(page, account);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("You are signed out on every device.")).toBeVisible();
  await expect(dialog.getByText("Your published listing is hidden.")).toHaveCount(listing ? 1 : 0);
  await dialog.getByRole("button", { name: "Email me a code" }).click();
  await expect(dialog.getByText(`We sent a 6-digit code to ${email}.`)).toBeVisible();

  // A wrong code changes nothing.
  await expect.poll(() => mailedCode(email)).not.toBeNull();
  const code = mailedCode(email) as string;
  guard.allow(422, /\/api\/account\/deletion/);
  await dialog.getByLabel("6-digit code").fill(code === "111111" ? "222222" : "111111");
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await expect(dialog.getByRole("alert")).toContainText("wrong or has expired");

  await dialog.getByLabel("6-digit code").fill(code);
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/auth\/deletion-scheduled/);
  await expect(page.getByRole("heading", { name: /will be deleted on \d+ \w+ \d{4}/ })).toBeVisible();

  // The listing is gone, even by its address.
  guard.allow(404, /./);
  if (listing) {
    await page.goto(listing);
    await expect(page.getByText(/could not be found/i)).toBeVisible();
  }

  // Signing in opens nothing by itself.
  guard.allow(403, /\/api\/(login|session\/login)/);
  await submitSignIn(page, email);
  await expect(page).toHaveURL(/\/auth\/keep-account/);
  await expect(page.getByRole("heading", { name: "Do you want to keep your account?" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth\/login/);

  await submitSignIn(page, email);
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

  if (listing) {
    await page.goto(listing);
    await expect(page.getByRole("heading", { name: "Kumasi Kente Weavers" })).toBeVisible();
  }
});
