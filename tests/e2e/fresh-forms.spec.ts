import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Next.js keeps the pages just left in memory: an "add" page must still open empty.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("adding a second group starts from an empty form", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const name = `Fake fresh ${testInfo.project.name} ${Date.now()}`;
    const add = page
        .locator('a[href^="/admin/groups/new"]')
        .filter({ visible: true })
        .first();
    const field = page.getByRole("textbox", { name: "Name in English" });
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto("/admin/cell-groups");
        await hydrated(page, "main");
        await add.click();
        await field.fill(name);
        await page.getByRole("button", { name: "Create group" }).click();
        await expect(page.getByRole("heading", { name })).toBeVisible();

        // Links, not page loads: only those keep the page.
        await page
            .getByRole("navigation", { name: "Breadcrumb" })
            .getByRole("link")
            .last()
            .click();
        await add.click();
        await expect(field).toHaveValue("");

        // An unfinished form comes back with the browser's back button.
        await field.fill("Fake draft");
        await page
            .getByRole("navigation", { name: "Breadcrumb" })
            .getByRole("link")
            .last()
            .click();
        await expect(add).toBeVisible();
        await page.goBack();
        await expect(field).toHaveValue("Fake draft");
    } finally {
        queryLocal(
            `delete from public.groups where name_en = '${name}' returning id`,
        );
    }
});
