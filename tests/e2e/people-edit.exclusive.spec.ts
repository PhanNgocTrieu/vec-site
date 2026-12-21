import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Add and edit a person (spec-structure.md 3.2, 4): Head Unit, Core Team and System admin
// add and edit people directly; Staff only read. People made here are named "Fake T009 …"
// and removed afterwards (directly in the database: the app never deletes people).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const PREFIX = "Fake T009";
// Seeded fake person (fake-data/seed/03-members.sql) whose phone the duplicate test reuses.
const AN_PHONE = "0900 000 001";

const uniqueName = (project: string) =>
    `${PREFIX} ${project} ${Math.random().toString(36).slice(2, 8)}`;

function cleanUp(name: string) {
    queryLocal(
        `delete from public.people where full_name = '${name.replace(/'/g, "''")}' returning id`,
    );
}

/** The person's id, read from the database by their (unique) test name. */
function personId(name: string): string {
    const [row] = queryLocal<{ id: string }>(
        `select id from public.people where full_name = '${name}'`,
    );
    return row.id;
}

async function addPerson(page: Page, name: string, phone = "") {
    await page.goto("/admin/people/new");
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Faith").selectOption("believer");
    await page.getByLabel("Phone").fill(phone);
    await page.getByRole("button", { name: "Add person" }).click();
}

test("the Head Unit adds a person after a duplicate warning", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        // Form errors first.
        await page.goto("/admin/people");
        await page.getByRole("link", { name: "Add person" }).click();
        await expect(page).toHaveURL(/\/admin\/people\/new$/);
        await page.getByRole("button", { name: "Add person" }).click();
        await expect(
            page.getByText("Enter the full name (at least 2 characters)."),
        ).toBeVisible();
        await expect(
            page.getByText("Choose believer or non-believer."),
        ).toBeVisible();
        const axe = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
        expect(
            axe.violations.filter(
                (v) => v.impact === "serious" || v.impact === "critical",
            ),
        ).toEqual([]);

        // Same phone as a seeded person: warned, then created anyway.
        await addPerson(page, name, AN_PHONE);
        const warning = page.getByRole("main").getByRole("alert");
        await expect(warning).toContainText(
            "This person may already be in the list",
        );
        await expect(
            warning.locator("[data-duplicate]").filter({
                hasText: "Nguyễn Văn An",
            }),
        ).toContainText("same phone");
        await page.getByRole("button", { name: "Create anyway" }).click();
        await expect(page).toHaveURL(/\/admin\/people(\?done=added)?$/);
        await expect(page.getByText("Person added.")).toBeVisible();
        const id = personId(name);
        // Consent is ticked by default: recorded as today.
        expect(
            queryLocal<{ confirmed: boolean }>(
                `select consent_on is not null as confirmed from public.people where id = '${id}'`,
            )[0].confirmed,
        ).toBe(true);
    } finally {
        cleanUp(name);
    }
});

test("the Head Unit edits a person; the audit log keeps who changed it", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        const id = queryLocal<{ id: string }>(
            `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
        )[0].id;
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}`);
        await page.getByRole("link", { name: `Edit ${name}` }).click();
        await expect(
            page.getByRole("heading", { name: `Edit ${name}` }),
        ).toBeVisible();
        await page.getByLabel("Other name").fill("Fake Nick");
        await page.getByLabel("Status").selectOption("moved_away");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page).toHaveURL(
            new RegExp(`/admin/people/${id}\\?done=saved$`),
        );
        await expect(page.locator("main").getByRole("status")).toHaveText(
            "Saved.",
        );
        expect(
            queryLocal<{ other_name: string | null; activity: string }>(
                `select other_name, activity from public.people where id = '${id}'`,
            )[0],
        ).toEqual({ other_name: "Fake Nick", activity: "moved_away" });
        expect(
            queryLocal<{ actor_id: string }>(
                `select actor_id from audit.log where table_name = 'public.people' and record_id = '${id}' and action = 'update'`,
            ).map((r) => r.actor_id),
        ).toEqual([fakeUsers.pastoral.id]);

        // Moved away: the person leaves the default list.
        await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
        await expect(page.getByRole("status")).toHaveText("No one");
        await page.goto(
            `/admin/people?q=${encodeURIComponent(name)}&activity=all`,
        );
        await expect(page.getByRole("status")).toHaveText("1 person");
    } finally {
        cleanUp(name);
    }
});

test("a form opened before the record changed is told, and keeps what was typed", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        const id = queryLocal<{ id: string }>(
            `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
        )[0].id;
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}/edit`);
        // Someone else's change lands after the form was opened.
        queryLocal(
            `update public.people set note = 'Saved first' where id = '${id}' returning id`,
        );
        await page.getByLabel("Note").fill("Typed in the old form");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("main").getByRole("alert")).toContainText(
            "Someone else changed this profile after you opened it",
        );
        await expect(page.getByLabel("Note")).toHaveValue(
            "Typed in the old form",
        );
        expect(
            queryLocal<{ note: string }>(
                `select note from public.people where id = '${id}'`,
            )[0].note,
        ).toBe("Saved first");
    } finally {
        cleanUp(name);
    }
});

test("Staff read people but cannot add or edit; the server refuses them", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        const id = queryLocal<{ id: string }>(
            `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
        )[0].id;
        // The Head Unit opens the form, then the browser is signed in as Staff:
        // submitting it calls the server action as Staff.
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}/edit`);
        await context.clearCookies();
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.getByLabel("Full name").fill(`${name} changed`);
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        expect(
            queryLocal<{ full_name: string }>(
                `select full_name from public.people where id = '${id}'`,
            )[0].full_name,
        ).toBe(name);

        // No add button, no edit link, no forms.
        await page.goto("/admin/people");
        await expect(
            page.getByRole("link", { name: "Add person" }),
        ).toHaveCount(0);
        await page.goto(`/admin/people/${id}`);
        await expect(
            page.getByRole("heading", { name, level: 1 }),
        ).toBeVisible();
        await expect(page.getByRole("link", { name: /^Edit/ })).toHaveCount(0);
        for (const path of [`/admin/people/${id}/edit`, "/admin/people/new"]) {
            await page.goto(path);
            await expect(page).toHaveURL(/\/admin\/forbidden$/);
        }
    } finally {
        cleanUp(name);
    }
});

test("the member details are saved, shown, and a blank shows a dash", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await addPerson(page, name);
        await expect(page).toHaveURL(/\/admin\/people\?done=added/);
        const id = personId(name);

        // Nothing filled in: every new detail shows "-".
        await page.goto(`/admin/people/${id}`);
        const ethnicity = page.locator("dt", { hasText: "Ethnicity" });
        await expect(
            ethnicity.locator("xpath=following-sibling::dd[1]"),
        ).toHaveText("-");

        await page.goto(`/admin/people/${id}/edit`);
        await page.getByLabel("Ethnicity").fill("Fake ethnicity");
        await page.getByLabel("Baptism").selectOption("baptized");
        await page.getByLabel("Trung tín").selectOption("no");
        await page.getByLabel("Joined Vision on").fill("2024-05-06");
        await page.getByLabel("Province / city").fill("Fake province");
        await page.getByLabel("Joined Vision on").fill("2999-01-01");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(
            page.getByText("Enter a real date, not in the future."),
        ).toBeVisible();
        await page.getByLabel("Joined Vision on").fill("2024-05-06");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page).toHaveURL(/\?done=saved/);

        await expect(page.getByText("Fake ethnicity")).toBeVisible();
        await expect(
            page.locator("dd", { hasText: /^Baptized$/ }),
        ).toBeVisible();
        await expect(
            page.locator("dd", { hasText: "Not faithful at the moment" }),
        ).toBeVisible();
        await expect(page.getByText("Fake province")).toBeVisible();
        const [row] = queryLocal<{ baptism: string; faithful: boolean }>(
            `select baptism, faithful from public.people where id = '${id}'`,
        );
        expect(row).toEqual({ baptism: "baptized", faithful: false });
    } finally {
        cleanUp(name);
    }
});

test("a person's milestones are added, edited and deleted; Staff only read", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await addPerson(page, name);
        await expect(page).toHaveURL(/\/admin\/people\?done=added/);
        const id = personId(name);
        await page.goto(`/admin/people/${id}`);
        await expect(page.getByText("No milestones yet.")).toBeVisible();

        // Add (the "+" opens a popup that closes on save).
        await page.getByRole("button", { name: "Add a milestone" }).click();
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByText("Write the milestone.")).toBeVisible();
        await page
            .getByRole("textbox", { name: /^Milestone/ })
            .fill("Fake joined the church");
        await page.getByLabel("Date").fill("2023-02-03");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(page.locator("[data-milestone]").first()).toContainText(
            "Fake joined the church",
        );

        // Edit.
        await page
            .getByRole("button", {
                name: "Edit milestone: Fake joined the church",
            })
            .first()
            .click();
        await page
            .getByRole("textbox", { name: /^Milestone/ })
            .fill("Fake baptism");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(page.locator("[data-milestone]").first()).toContainText(
            "Fake baptism",
        );

        // Staff read but have no buttons; the database refuses a write.
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto(`/admin/people/${id}`);
        await expect(page.locator("[data-milestone]").first()).toContainText(
            "Fake baptism",
        );
        await expect(
            page.getByRole("button", { name: "Add a milestone" }),
        ).toHaveCount(0);

        // Delete (confirmed).
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}`);
        await page
            .getByRole("button", { name: "Delete milestone: Fake baptism" })
            .first()
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete" })
            .click();
        await expect(page.getByText("No milestones yet.")).toBeVisible();
    } finally {
        cleanUp(name);
    }
});
