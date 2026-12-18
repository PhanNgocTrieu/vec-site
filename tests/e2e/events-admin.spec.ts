import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Managing events (spec-structure.md 3.2): Head Unit, Core Team and System admin add,
// edit, cancel and delete; Staff read. No registrations. Each test adds its own event and
// removes it afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: fake-data/seed/12-events.sql.
const RETREAT = "99999999-0000-4000-8000-000000000202";

function dropEvent(slug: string) {
    queryLocal(`delete from public.events where slug = '${slug}' returning id`);
}

test("the Head Unit adds a public event, edits it, cancels it and deletes it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    const slug = `fake-e2e-${tag}`;
    dropEvent(slug);
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto("/admin/events");
        await page.getByRole("link", { name: "Add event" }).click();
        await expect(page).toHaveURL(/\/admin\/events\/new$/);
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Add event" });
        await form.getByLabel("Title (English)").fill(`Fake E2E event ${tag}`);
        await form.getByLabel("Web address").fill(slug);
        await form.getByLabel("Starts", { exact: true }).fill("01/05/2030");
        await form.getByLabel("Starts, time", { exact: true }).fill("09:00");
        await form
            .getByLabel("Who it is for")
            .selectOption({ label: "Public (on the website)" });
        await form.getByLabel("Published").check();
        await expect(form.getByLabel("Take registrations")).toHaveCount(0);
        await form.getByRole("button", { name: "Add event" }).click();
        await expect(page.getByText("Event added.")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            `Fake E2E event ${tag}`,
        );

        // The page only shows the event; "Edit" opens the form.
        await expect(
            page.getByRole("form", { name: "Edit event" }),
        ).toHaveCount(0);
        await page.getByRole("link", { name: "Edit", exact: true }).click();
        await hydrated(page, "main form");
        const edit = page.getByRole("form", { name: "Edit event" });
        await edit.getByLabel("Place").fill("Fake hall");
        await edit.getByRole("button", { name: "Save" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
        await expect(page.locator('[data-info="Place"] dd')).toHaveText(
            "Fake hall",
        );
        expect(
            queryLocal<{ location: string }>(
                `select location from public.events where slug = '${slug}'`,
            )[0].location,
        ).toBe("Fake hall");

        // Cancel from the ⋮ menu, with a confirmation.
        const more = page.getByRole("button", { name: /^More actions for / });
        await more.click();
        await page
            .getByRole("menuitem", { name: "Cancel", exact: true })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Cancel the event" })
            .click();
        await expect(page.getByText("This event is cancelled.")).toBeVisible();
        await more.click();
        await expect(
            page.getByRole("menuitem", { name: "Restore", exact: true }),
        ).toBeVisible();

        // Delete, with a confirmation.
        await page
            .getByRole("menuitem", { name: "Delete", exact: true })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete the event" })
            .click();
        await expect(page).toHaveURL(/\/admin\/events(\?done=deleted)?$/);
        await expect(page.getByText("Event deleted.")).toBeVisible();
        expect(
            queryLocal(`select 1 from public.events where slug = '${slug}'`),
        ).toHaveLength(0);
    } finally {
        dropEvent(slug);
    }
});

test("Core Team adds an internal event for any group", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const slug = `fake-e2e-group-${testInfo.project.name}-${Math.random().toString(36).slice(2, 7)}`;
    dropEvent(slug);
    try {
        await signInAs(context, fakeUsers.coreLeader, baseURL!);
        await page.goto("/admin/events/new");
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Add event" });
        const audience = form.getByLabel("Who it is for");
        await expect(
            audience.getByRole("option", { name: "Public (on the website)" }),
        ).toHaveCount(1);
        await audience.selectOption({ label: "Hai Chau group (fake)" });
        await form.getByLabel("Title (English)").fill("Fake group dinner");
        await form.getByLabel("Web address").fill(slug);
        await form.getByLabel("Starts", { exact: true }).fill("01/06/2030");
        await form.getByLabel("Starts, time", { exact: true }).fill("18:00");
        await form.getByRole("button", { name: "Add event" }).click();
        await expect(page.getByText("Event added.")).toBeVisible();
        expect(
            queryLocal<{ is_public: boolean }>(
                `select is_public from public.events where slug = '${slug}'`,
            )[0].is_public,
        ).toBe(false);
    } finally {
        dropEvent(slug);
    }
});

test("Staff read events but do not change them", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/events");
    await expect(
        page
            .getByRole("main")
            .getByRole("link", { name: "Church retreat (fake)" })
            .locator("visible=true")
            .first(),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Add event" })).toHaveCount(0);

    await page.goto(`/admin/events/${RETREAT}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Church retreat (fake)",
    );
    await expect(page.getByRole("region", { name: "Details" })).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Edit", exact: true }),
    ).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: /^More actions for / }),
    ).toHaveCount(0);
    await page.goto(`/admin/events/${RETREAT}/edit`);
    await expect(page).toHaveURL(/\/admin\/forbidden$/);

    await page.goto("/admin/events/new");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("dates and times are typed or picked", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto("/admin/events/new");
    await hydrated(page, "main form");
    const form = page.getByRole("form", { name: "Add event" });
    const date = form.getByLabel("Starts", { exact: true });
    const time = form.getByLabel("Starts, time", { exact: true });

    // Picked: "Today" on the calendar, then a time from the list.
    await form.getByRole("button", { name: "Open calendar: Starts" }).click();
    await page
        .getByRole("dialog")
        .getByRole("button", { name: "Today", exact: true })
        .click();
    const today = new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).format(new Date());
    await expect(date).toHaveValue(today);
    await form.getByRole("button", { name: "Choose a time: Starts" }).click();
    await page
        .getByRole("list", { name: "Times for Starts" })
        .getByRole("button", { name: "19:30" })
        .click();
    await expect(time).toHaveValue("19:30");

    // Typed in short forms, then shown in full.
    await date.fill("5/1/2031");
    await time.fill("7h15");
    await time.blur();
    await expect(date).toHaveValue("05/01/2031");
    await expect(time).toHaveValue("07:15");
    await expect(form.getByText("Sunday", { exact: true })).toBeVisible();
});
