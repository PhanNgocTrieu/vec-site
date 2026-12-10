import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T009: add and edit a person (spec US2). People made here are named "Fake T009 …"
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

test.describe("as the Secretary", () => {
    test.beforeEach(async ({ context, baseURL }) => {
        await signInAs(context, fakeUsers.secretary, baseURL!);
    });

    test("adds a person after a duplicate warning, edits them, and they leave the default list when they move away", async ({
        page,
    }, info) => {
        const name = uniqueName(info.project.name);
        try {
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
            await expect(page).toHaveURL(/\/admin\/people\?done=added$/);
            await expect(page.getByText("Person added.")).toBeVisible();
            const id = personId(name);
            // Consent is ticked by default: recorded as today.
            expect(
                queryLocal<{ confirmed: boolean }>(
                    `select consent_on is not null as confirmed from public.people where id = '${id}'`,
                )[0].confirmed,
            ).toBe(true);

            // Edit from the list.
            await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
            await page.getByRole("link", { name: `Edit ${name}` }).click();
            await page.getByLabel("Other name").fill("Fake Nick");
            await page.getByRole("button", { name: "Save changes" }).click();
            await expect(page).toHaveURL(/\/admin\/people\?done=saved$/);
            await expect(page.getByText("Changes saved.")).toBeVisible();

            // Moved away: the person leaves the default list. The Secretary is not offered
            // the milestone: Head Unit and Core Team mark milestones (004 T035, plan D32).
            await page.goto(`/admin/people/${id}/edit`);
            await expect(page.getByLabel("Other name")).toHaveValue(
                "Fake Nick",
            );
            await page.getByLabel("Status").selectOption("moved_away");
            await expect(
                page.getByLabel("Also add the milestone “Moved away”"),
            ).toHaveCount(0);
            await page.getByRole("button", { name: "Save changes" }).click();
            await expect(page).toHaveURL(/done=saved/);

            await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
            await expect(page.getByRole("status")).toHaveText("No one");
            await page.goto(
                `/admin/people?q=${encodeURIComponent(name)}&activity=all`,
            );
            await expect(page.getByRole("status")).toHaveText("1 person");
            expect(
                queryLocal<{ type_code: string }>(
                    `select type_code from public.milestones where person_id = '${id}'`,
                ).map((m) => m.type_code),
            ).toEqual([]);
        } finally {
            cleanUp(name);
        }
    });

    test("a second tab editing the same person is told, and keeps what was typed", async ({
        page,
        context,
    }, info) => {
        const name = uniqueName(info.project.name);
        try {
            await addPerson(page, name);
            await expect(page).toHaveURL(/done=added/);
            const id = personId(name);

            const other = await context.newPage();
            await other.goto(`/admin/people/${id}/edit`);
            await page.goto(`/admin/people/${id}/edit`);

            await page.getByLabel("Note").fill("Saved first");
            await page.getByRole("button", { name: "Save changes" }).click();
            await expect(page).toHaveURL(/done=saved/);

            await other.getByLabel("Note").fill("Typed in the second tab");
            await other.getByRole("button", { name: "Save changes" }).click();
            await expect(
                other.getByRole("main").getByRole("alert"),
            ).toContainText(
                "Someone else changed this profile after you opened it",
            );
            await expect(other.getByLabel("Note")).toHaveValue(
                "Typed in the second tab",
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
});

test("a Deacon can view but not edit, and the server refuses their changes", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await addPerson(page, name);
        await expect(page).toHaveURL(/done=added/);
        const id = personId(name);

        // The Secretary opens the form, then the browser is signed in as the Deacon:
        // submitting it calls the server action as the Deacon.
        await page.goto(`/admin/people/${id}/edit`);
        await context.clearCookies();
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await page.getByLabel("Full name").fill(`${name} changed`);
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        expect(
            queryLocal(`select 1 from public.people where id = '${id}'
                and full_name = '${name}'`),
        ).toHaveLength(1);

        // The Deacon sees the list without add or edit links (their language: Vietnamese).
        await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
        await expect(page.getByRole("status")).toHaveText("1 người");
        await expect(
            page.getByRole("link", { name: "Thêm người" }),
        ).toHaveCount(0);
        await expect(page.getByRole("link", { name: /^Sửa/ })).toHaveCount(0);
        for (const path of ["/admin/people/new", `/admin/people/${id}/edit`]) {
            await page.goto(path);
            await expect(page).toHaveURL(/\/admin\/forbidden$/);
        }
    } finally {
        cleanUp(name);
    }
});
