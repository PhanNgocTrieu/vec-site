import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Operation → Home Page, About Us, Visit Us, Contact and Events (spec decisions 43-46):
// content blocks and public events are added and edited in a popup, deleted after a
// confirmation; the church details are one form. Each run adds its own rows.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("a content manager adds, edits and deletes a block of the About Us page", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const title = `Fake E2E block ${tag}`;
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/pages/about");
        await expect(
            page.getByRole("heading", { level: 1, name: "About Us" }),
        ).toBeVisible();
        await hydrated(page, 'main button[aria-label="Add a block"]');

        // Adding goes through the "+" button and a popup; an empty block is refused.
        await page.getByRole("button", { name: "Add a block" }).click();
        const dialog = page.getByRole("dialog", { name: "Add a block" });
        await dialog.getByRole("button", { name: "Add block" }).click();
        await expect(dialog).toContainText(
            "Enter a title or a text in at least one language.",
        );
        await dialog.getByLabel("Title").nth(1).fill(title);
        await dialog.getByLabel("Text").nth(1).fill("Fake text for the test.");
        await dialog.getByRole("button", { name: "Add block" }).click();
        await expect(dialog).toBeHidden();
        const row = page.locator("[data-block]:visible").filter({
            hasText: title,
        });
        await expect(row).toContainText("Shown");

        // Edit: hide the block.
        await page
            .getByRole("button", { name: `Edit block ${title}` })
            .locator("visible=true")
            .click();
        const edit = page.getByRole("dialog", { name: "Edit block" });
        await edit.getByLabel("Show this block on the page").uncheck();
        await edit.getByRole("button", { name: "Save" }).click();
        await expect(edit).toBeHidden();
        await expect(row).toContainText("Hidden");

        // Delete after a confirmation.
        await page
            .getByRole("button", { name: `Delete block ${title}` })
            .locator("visible=true")
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete", exact: true })
            .click();
        await expect(row).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.page_blocks where title_en = '${title}' returning id`,
        );
    }
});

test("a public event is added from the + popup, featured, and deleted", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const title = `Fake E2E event ${tag}`;
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/events");
        await expect(
            page.getByRole("heading", { level: 1, name: "Events" }),
        ).toBeVisible();
        await hydrated(page, 'main button[aria-label="Add an event"]');
        await page.getByRole("button", { name: "Add an event" }).click();
        const dialog = page.getByRole("dialog", { name: "Add an event" });
        await dialog.getByLabel("Name").nth(1).fill(title);
        await dialog.getByLabel("Place").fill("Fake hall");
        await dialog.getByLabel("Starts", { exact: true }).fill("01/06/2030");
        await dialog.getByLabel("Starts, time", { exact: true }).fill("09:00");
        // The end before the start is refused.
        await dialog.getByLabel("Ends", { exact: true }).fill("01/05/2030");
        await dialog.getByLabel("Ends, time", { exact: true }).fill("10:00");
        await dialog.getByRole("button", { name: "Add event" }).click();
        await expect(dialog).toContainText("The end is before the start.");
        await dialog.getByLabel("Ends", { exact: true }).fill("01/06/2030");
        await dialog.getByLabel("Ends", { exact: true }).press("Tab");
        await dialog.getByLabel("Feature this event on the home page").check();
        await dialog.getByLabel("Publish now").check();
        await dialog.getByRole("button", { name: "Add event" }).click();
        await expect(dialog).toBeHidden();
        const row = page.locator("[data-public-event]:visible").filter({
            hasText: title,
        });
        await expect(row).toContainText("Published");
        await expect(row).toContainText("Featured");
        // Independent of plans: nothing was added to the plans table.
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from public.plans where title = '${title}'`,
            )[0].n,
        ).toBe(0);

        await page
            .getByRole("button", { name: `Delete event ${title}` })
            .locator("visible=true")
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete", exact: true })
            .click();
        await expect(row).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.public_events where title_en = '${title}' returning id`,
        );
    }
});
