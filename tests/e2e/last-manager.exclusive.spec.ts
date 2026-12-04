import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";
import { profileStatus, updateProfile } from "./helpers/test-users";

// 001 T023: the last user manager cannot remove their own right or disable themselves
// (spec US2; database rule VEC01 from T014). This needs the seeded Pastoral Team account
// disabled for a moment, which would break other tests, so it runs in the "exclusive"
// project, after the desktop and mobile projects (playwright.config.ts).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const LAST_MANAGER = /^Not saved: nobody else would be able to manage users\./;

test("the last user manager is stopped with a clear message", async ({
    page,
    context,
    baseURL,
}) => {
    const sysadmin = fakeUsers.sysadmin;
    // Leave the System admin as the only active user manager.
    await updateProfile(fakeUsers.pastoral.id, { status: "disabled" });
    try {
        await signInAs(context, sysadmin, baseURL!);
        await page.goto(`/admin/users/${sysadmin.id}`);
        await expect(page.getByText("This is you")).toBeVisible();
        const alert = page.getByRole("main").getByRole("alert");

        // Removing their own System admin responsibility.
        await page.getByLabel("System admin").uncheck();
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(alert).toHaveText(LAST_MANAGER);
        await page.reload();
        await expect(page.getByLabel("System admin")).toBeChecked();

        // Disabling their own account (the confirmation warns it is their own).
        await page.getByRole("button", { name: "Disable account" }).click();
        const dialog = page.getByRole("alertdialog");
        await expect(dialog).toContainText("This is your own account.");
        await dialog.getByRole("button", { name: "Disable" }).click();
        await expect(alert).toHaveText(LAST_MANAGER);
        expect(await profileStatus(sysadmin.id)).toBe("active");

        // A hand-over in one save is allowed: gain Pastoral Team, drop System admin.
        await page.reload();
        await page
            .getByLabel("Position")
            .selectOption({ label: "Pastoral Team" });
        await page.getByLabel("System admin").uncheck();
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(page.getByRole("main").getByRole("status")).toHaveText(
            /^Saved\./,
        );
        // And back, so the seed is as it was.
        await page.getByLabel("Position").selectOption({ label: "Staff" });
        await page.getByLabel("System admin").check();
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(page.getByRole("main").getByRole("status")).toHaveText(
            /^Saved\./,
        );
    } finally {
        await updateProfile(fakeUsers.pastoral.id, { status: "active" });
    }
    expect(await profileStatus(fakeUsers.pastoral.id)).toBe("active");
});
