import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";
import { profileStatus } from "./helpers/test-users";

// 001 T023: the last user manager cannot remove their own right or disable themselves
// (spec US2; database rule VEC01 from T014). Since 004 T019 the seeded System admin is the
// only user manager. It tries to change that account, so it runs in the "exclusive"
// project, after the desktop and mobile projects (playwright.config.ts).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const LAST_MANAGER = /^Not saved: nobody else would be able to manage users\./;

test("the last user manager is stopped with a clear message", async ({
    page,
    context,
    baseURL,
}) => {
    const sysadmin = fakeUsers.sysadmin;
    await signInAs(context, sysadmin, baseURL!);
    await page.goto(`/admin/users/${sysadmin.id}`);
    await expect(page.getByText("This is you")).toBeVisible();
    const alert = page.getByRole("main").getByRole("alert");

    // Removing their own System admin responsibility.
    await page.getByLabel("System admin").uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(alert).toHaveText(LAST_MANAGER);
    await expect(alert).toContainText(
        "First give another active person the System admin responsibility.",
    );
    await page.reload();
    await expect(page.getByLabel("System admin")).toBeChecked();

    // Disabling their own account (the confirmation warns it is their own).
    await page.getByRole("button", { name: "Disable account" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("This is your own account.");
    await dialog.getByRole("button", { name: "Disable" }).click();
    await expect(alert).toHaveText(LAST_MANAGER);
    expect(await profileStatus(sysadmin.id)).toBe("active");

    // Taking the Head Unit position does not replace System admin: the Head Unit no
    // longer manages users (004 T019, spec 001 v0.4).
    await page.reload();
    await page.getByLabel("Position").selectOption({ label: "Head Unit" });
    await page.getByLabel("System admin").uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(alert).toHaveText(LAST_MANAGER);
    await page.reload();
    await expect(page.getByLabel("Position")).toHaveValue("staff");
    await expect(page.getByLabel("System admin")).toBeChecked();
});
