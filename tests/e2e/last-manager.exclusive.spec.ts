import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// The last user manager cannot remove their own right (database rule VEC01), and nobody
// can remove their own account. The seeded System admin is the only user manager. It tries to change that account, so it runs in the "exclusive"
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

    // Their own page offers no removal.
    await expect(page.getByRole("button", { name: "Remove user" })).toHaveCount(
        0,
    );

    // Taking the Head Unit position does not replace System admin: the Head Unit does
    // not manage users.
    await page.reload();
    await page.getByLabel("Position").selectOption({ label: "Head Unit" });
    await page.getByLabel("System admin").uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(alert).toHaveText(LAST_MANAGER);
    await page.reload();
    await expect(page.getByLabel("Position")).toHaveValue("staff");
    await expect(page.getByLabel("System admin")).toBeChecked();
});
