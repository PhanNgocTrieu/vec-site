import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T009: add and edit a person (spec US2). Since T034 (plan D31) the Secretary only
// adds people, and every change goes through a request: the Head Unit sends, the Core Team
// Leader approves. People made here are named "Fake T009 …" and removed afterwards
// (directly in the database: the app never deletes people; their requests go with them).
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

test("the Secretary adds a person after a duplicate warning, and edits no one", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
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

        // No edit link in the list or on the profile, and no form (plan D31).
        await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
        await expect(page.getByRole("status")).toHaveText("1 person");
        await expect(page.getByRole("link", { name: /^Edit/ })).toHaveCount(0);
        await page.goto(`/admin/people/${id}`);
        await expect(
            page.getByRole("link", { name: "Suggest changes" }),
        ).toHaveCount(0);
        await page.goto(`/admin/people/${id}/edit`);
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        cleanUp(name);
    }
});

test("the Head Unit suggests changes; the record changes when the Core Team Leader approves", async ({
    browser,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    const sender = await browser.newContext();
    const reviewer = await browser.newContext();
    try {
        const id = queryLocal<{ id: string }>(
            `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
        )[0].id;
        const page = await sender.newPage();
        await signInAs(sender, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}`);
        await page.getByRole("link", { name: "Suggest changes" }).click();
        await expect(
            page.getByRole("heading", { name: `Suggest changes for ${name}` }),
        ).toBeVisible();
        await page.getByLabel("Other name").fill("Fake Nick");
        // Moved away: the Head Unit marks milestones (plan D32), recorded at once.
        await page.getByLabel("Status").selectOption("moved_away");
        await expect(
            page.getByLabel("Also add the milestone “Moved away”"),
        ).toBeChecked();
        await page.getByRole("button", { name: "Send for approval" }).click();
        await expect(page).toHaveURL(
            new RegExp(`/admin/people/${id}\\?done=sent$`),
        );
        await expect(page.locator("main").getByRole("status")).toHaveText(
            "Sent for approval. The record changes once it is approved.",
        );
        expect(
            queryLocal<{ other_name: string | null; activity: string }>(
                `select other_name, activity from public.people where id = '${id}'`,
            )[0],
        ).toEqual({ other_name: null, activity: "active" });
        expect(
            queryLocal<{ type_code: string }>(
                `select type_code from public.milestones where person_id = '${id}'`,
            ).map((m) => m.type_code),
        ).toEqual(["moved_out"]);

        // The Head Unit does not review their own request.
        await page.goto("/admin/member-changes");
        await expect(page.getByRole("heading", { name })).toHaveCount(0);
        const sent = page
            .locator("[data-sent-request]")
            .filter({ hasText: name });
        await expect(sent).toContainText("Waiting for approval");
        await expect(sent).toContainText("Changes: Other name, Status");

        const review = await reviewer.newPage();
        await signInAs(reviewer, fakeUsers.coreLeader, baseURL!);
        await review.goto("/admin/member-changes");
        const request = review.getByRole("listitem").filter({
            has: review.getByRole("heading", { name }),
        });
        await expect(
            request.locator('[data-field="activity"]').getByRole("cell"),
        ).toHaveText(["Active", "Moved away"]);
        await request
            .getByRole("button", { name: `Approve the changes for ${name}` })
            .click();
        await review
            .getByRole("alertdialog")
            .getByRole("button", { name: "Approve" })
            .click();
        await expect(review.locator("main").getByRole("status")).toHaveText(
            "Approved. The record is updated.",
        );

        // Moved away: the person leaves the default list.
        await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
        await expect(page.getByRole("status")).toHaveText("No one");
        await page.goto(
            `/admin/people?q=${encodeURIComponent(name)}&activity=all`,
        );
        await expect(page.getByRole("status")).toHaveText("1 person");
        await page.goto("/admin/member-changes");
        await expect(sent).toContainText("Approved");
    } finally {
        cleanUp(name);
        await sender.close();
        await reviewer.close();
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
        // Someone's approved change lands after the form was opened.
        queryLocal(
            `update public.people set note = 'Approved first' where id = '${id}' returning id`,
        );
        await page.getByLabel("Note").fill("Typed in the old form");
        await page.getByRole("button", { name: "Send for approval" }).click();
        await expect(page.getByRole("main").getByRole("alert")).toContainText(
            "Someone else changed this profile after you opened it",
        );
        await expect(page.getByLabel("Note")).toHaveValue(
            "Typed in the old form",
        );
        expect(
            queryLocal(
                `select 1 from public.member_change_requests where person_id = '${id}'`,
            ),
        ).toHaveLength(0);
    } finally {
        cleanUp(name);
    }
});

test("Core Team suggests changes only for the people they are responsible for; the server refuses others", async ({
    page,
    context,
    baseURL,
}, info) => {
    const name = uniqueName(info.project.name);
    try {
        const id = queryLocal<{ id: string }>(
            `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
        )[0].id;
        // The Head Unit opens the form, then the browser is signed in as the Secretary:
        // submitting it calls the server action as the Secretary.
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}/edit`);
        await context.clearCookies();
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.getByLabel("Full name").fill(`${name} changed`);
        await page.getByRole("button", { name: "Send for approval" }).click();
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        expect(
            queryLocal(
                `select 1 from public.member_change_requests where person_id = '${id}'`,
            ),
        ).toHaveLength(0);

        // The Deacon (Vietnamese): someone in no group they supervise has no button and no
        // form; a member of a ministry reporting to them (Hoàng Gia Huy, Media) has.
        await context.clearCookies();
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await page.goto(`/admin/people/${id}`);
        await expect(
            page.getByRole("heading", { name, level: 1 }),
        ).toBeVisible();
        await expect(
            page.getByRole("link", { name: "Đề nghị sửa" }),
        ).toHaveCount(0);
        await page.goto(`/admin/people/${id}/edit`);
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: "Không tìm thấy trang",
            }),
        ).toBeVisible();
        await page.goto("/admin/people/bbbbbbbb-0000-4000-8000-000000000011");
        await page.getByRole("link", { name: "Đề nghị sửa" }).click();
        await expect(
            page.getByRole("heading", {
                name: "Đề nghị sửa hồ sơ của Hoàng Gia Huy",
            }),
        ).toBeVisible();
        await page.goto("/admin/people/new");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        cleanUp(name);
    }
});
