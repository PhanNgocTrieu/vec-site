import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// 005 T011 (US4, plan D16): managing events and their registrations. Each test adds its
// own event and removes it afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

function dropEvent(slug: string) {
    queryLocal(
        `delete from public.event_registrations where event_id in (select id from public.events where slug = '${slug}') returning id`,
    );
    queryLocal(`delete from public.events where slug = '${slug}' returning id`);
}

test("Media adds a public event, moves the first on the waiting list up, and downloads the list", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const slug = `fake-e2e-${tag}`;
    dropEvent(slug);
    try {
        await signInAs(context, fakeUsers.media, baseURL!);
        await page.goto("/admin/events/new");
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Add event" });
        await form.getByLabel("Title (English)").fill(`Fake E2E event ${tag}`);
        await form.getByLabel("Web address").fill(slug);
        await form.getByLabel("Starts").fill("2030-05-01T09:00");
        // Media manages public events only: chosen already.
        await expect(form.getByLabel("Who it is for")).toHaveValue("public");
        await form.getByLabel("Published").check();
        await form.getByLabel("Take registrations").check();
        await form.getByLabel("Seats").fill("1");
        await form.getByRole("button", { name: "Add a question" }).click();
        await form
            .getByLabel("Question 1 (English)")
            .fill("Fake: any food needs?");
        await form.getByRole("button", { name: "Add event" }).click();
        await expect(page.getByText("Event added.")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            `Fake E2E event ${tag}`,
        );

        // Two by hand: the second goes on the waiting list.
        const regs = page.getByRole("region", { name: "Registrations" });
        const add = regs.getByRole("form", { name: "Add someone by hand" });
        for (const [name, email] of [
            ["Fake First", `first-${tag}@vision-fake.test`],
            ["Fake Second", `second-${tag}@vision-fake.test`],
        ]) {
            await add.getByLabel("Full name").fill(name);
            await add.getByLabel("Email").fill(email);
            await add.getByRole("button", { name: "Add" }).click();
            await expect(add.getByRole("status")).toBeVisible();
        }
        await expect(add.getByRole("status")).toHaveText(
            "The event is full: added to the waiting list.",
        );
        const promote = regs.getByRole("button", {
            name: "Move to registered: Fake Second",
        });
        await expect(promote).toBeDisabled();

        // Cancelling frees the seat; the first on the waiting list moves up.
        await regs
            .getByRole("button", { name: "Cancel registration: Fake First" })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Cancel registration" })
            .click();
        await expect(promote).toBeEnabled();
        await promote.click();
        const second = regs
            .locator("[data-registration]")
            .filter({ hasText: "Fake Second" });
        await expect(second).toContainText("Registered");
        const came = second.getByRole("button", { name: "Came: Fake Second" });
        await came.click();
        await expect(came).toHaveAttribute("aria-pressed", "true");

        const [download] = await Promise.all([
            page.waitForEvent("download"),
            regs.getByRole("link", { name: "Download Excel" }).click(),
        ]);
        expect(download.suggestedFilename()).toBe(`Registrations ${slug}.xlsx`);
        expect(
            readFileSync((await download.path())!)
                .subarray(0, 2)
                .toString(),
        ).toBe("PK");
    } finally {
        dropEvent(slug);
    }
});

test("a group lead adds only internal events for their own group", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const slug = `fake-e2e-lead-${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    dropEvent(slug);
    try {
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.goto("/admin/events/new");
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Add event" });
        const audience = form.getByLabel("Who it is for");
        await expect(audience.getByRole("option")).toHaveText([
            "Choose…",
            "Hai Chau group (fake)",
        ]);
        await form.getByLabel("Title (English)").fill("Fake group dinner");
        await form.getByLabel("Web address").fill(slug);
        await form.getByLabel("Starts").fill("2030-06-01T18:00");
        await form.getByRole("button", { name: "Add event" }).click();
        await expect(page.getByText("Event added.")).toBeVisible();

        // A public event (Media's) is not theirs to open.
        await page.goto("/admin/events/99999999-0000-4000-8000-000000000202");
        await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
            /Retreat/,
        );
        await page.goto("/admin/events");
        // Their own event, not the public ones.
        await expect(
            page
                .locator("[data-event]")
                .filter({ hasText: "Fake group dinner" }),
        ).not.toHaveCount(0);
        await expect(
            page
                .locator("[data-event]")
                .filter({ hasText: /Retreat|Christmas|Easter/ }),
        ).toHaveCount(0);
    } finally {
        dropEvent(slug);
    }
});

test("someone who manages no event cannot open Events", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/events");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});
