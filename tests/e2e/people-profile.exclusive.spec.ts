import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { openMenuSection } from "./helpers/admin-menu";

// 004 T010: the profile page, milestones and milestone types (spec US2, US4). Since T035
// (plan D32) the Head Unit and Core Team mark milestones and only the System admin edits
// milestone types. Exclusive: it adds people, milestones and a milestone type, which would
// change what parallel tests count. Everything made here is named "Fake T010 …" or "Fake
// T035 …" and removed afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const suffix = () => Math.random().toString(36).slice(2, 8);
// Seeded fake person in the Son Tra group, outside the fake Leader's Hai Chau group.
const AN = "bbbbbbbb-0000-4000-8000-000000000001";

function addPerson(name: string): string {
    return queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
    )[0].id;
}

const timeline = (page: Page) =>
    page.getByRole("region", { name: "Milestones" });

async function addMilestone(
    page: Page,
    type: string,
    date: { year: string; month?: string; day?: string },
) {
    await page.getByRole("button", { name: "Add milestone" }).click();
    const form = page.getByRole("form", { name: "Add milestone" });
    await form.getByLabel("Milestone").selectOption({ label: type });
    await form.getByLabel("Year").fill(date.year);
    if (date.month) await form.getByLabel("Month").selectOption(date.month);
    if (date.day) await form.getByLabel("Day").selectOption(date.day);
    await form.getByRole("button", { name: "Save milestone" }).click();
    await expect(form).toBeHidden();
}

test("milestones with partial dates, in order, filterable, with archived types kept", async ({
    page,
    context,
    browser,
    baseURL,
}) => {
    const name = `Fake T010 ${suffix()}`;
    const typeEn = `Fake T010 type ${suffix()}`;
    const id = addPerson(name);
    // Milestone types in a second window, as the System admin.
    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await signInAs(adminContext, fakeUsers.sysadmin, baseURL!);

        // From the list, the name opens the profile.
        await page.goto(`/admin/people?q=${encodeURIComponent(name)}`);
        await page.getByRole("link", { name, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/people/${id}$`));
        await expect(timeline(page)).toContainText("No milestones yet.");

        // Year only, then month and year: shown as known, oldest first.
        await addMilestone(page, "Baptism", { year: "1950" });
        await addMilestone(page, "Came to faith", { year: "1949", month: "6" });
        await expect(
            timeline(page).locator("[data-milestone-date]"),
        ).toHaveText(["06/1949", "1950"]);
        await expect(
            timeline(page).locator("[data-milestone-type]"),
        ).toHaveText(["Came to faith", "Baptism"]);

        // A day that does not exist is refused.
        await page.getByRole("button", { name: "Add milestone" }).click();
        const form = page.getByRole("form", { name: "Add milestone" });
        await form.getByLabel("Milestone").selectOption({ label: "Marriage" });
        await form.getByLabel("Year").fill("1970");
        await form.getByLabel("Month").selectOption("2");
        await form.getByLabel("Day").selectOption("30");
        await form.getByRole("button", { name: "Save milestone" }).click();
        await expect(form).toContainText("This date does not exist.");
        await form.getByRole("button", { name: "Cancel" }).click();

        // "Baptized between" on the list finds them by the year-only date.
        await page.goto(
            `/admin/people?q=${encodeURIComponent(name)}&baptizedFrom=1950-01-01&baptizedTo=1950-12-31`,
        );
        await expect(page.getByRole("status")).toHaveText("1 person");
        await page.goto(
            `/admin/people?q=${encodeURIComponent(name)}&baptizedFrom=1951-01-01`,
        );
        await expect(page.getByRole("status")).toHaveText("No one");

        // Edit: the baptism becomes March 1950.
        await page.goto(`/admin/people/${id}`);
        await page
            .getByRole("button", { name: "Edit milestone Baptism" })
            .click();
        const edit = page.getByRole("form", { name: "Edit milestone" });
        await expect(edit.getByLabel("Year")).toHaveValue("1950");
        await edit.getByLabel("Month").selectOption("3");
        await edit.getByRole("button", { name: "Save milestone" }).click();
        await expect(
            timeline(page).locator("[data-milestone-date]"),
        ).toHaveText(["06/1949", "03/1950"]);

        // A new type, used, then archived: no longer offered, still shown.
        await admin.goto("/admin/settings/milestone-types");
        const add = admin.getByRole("form", { name: "Add a milestone type" });
        await add.getByLabel("Name in English").fill(typeEn);
        await add.getByLabel("Name in Vietnamese").fill(`${typeEn} (vi)`);
        await add.getByRole("button", { name: "Add type" }).click();
        await expect(admin.getByText(`${typeEn} (vi)`)).toBeVisible();

        await page.goto(`/admin/people/${id}`);
        await addMilestone(page, typeEn, { year: "1960" });
        await admin.getByRole("button", { name: `Archive ${typeEn}` }).click();
        await expect(
            admin.getByRole("button", { name: `Use ${typeEn} again` }),
        ).toBeVisible();

        await page.goto(`/admin/people/${id}`);
        await expect(
            timeline(page).locator("[data-milestone-type]"),
        ).toHaveText(["Came to faith", "Baptism", typeEn]);
        await page.getByRole("button", { name: "Add milestone" }).click();
        const options = await page
            .getByRole("form", { name: "Add milestone" })
            .getByLabel("Milestone")
            .locator("option")
            .allTextContents();
        expect(options).toContain("Baptism");
        expect(options).not.toContain(typeEn);

        // Delete asks first.
        await page
            .getByRole("button", { name: `Delete milestone ${typeEn}` })
            .click();
        await page.getByRole("button", { name: "Delete milestone" }).click();
        await expect(
            timeline(page).locator("[data-milestone-type]"),
        ).toHaveText(["Came to faith", "Baptism"]);
    } finally {
        await adminContext.close();
        queryLocal(`delete from public.people where id = '${id}' returning id`);
        queryLocal(
            `delete from public.milestone_types where name_en = '${typeEn}' returning code`,
        );
    }
});

test("a Deacon marks milestones but does not edit the record; a group lead does not open it", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake T035 ${suffix()}`;
    const id = addPerson(name);
    try {
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await page.goto(`/admin/people/${AN}`);
        await expect(
            page.getByRole("heading", { name: "Nguyễn Văn An", level: 1 }),
        ).toBeVisible();
        // The Deacon's language is Vietnamese.
        const milestones = page.getByRole("region", { name: "Cột mốc" });
        await expect(milestones).toContainText("Báp-têm");
        await expect(page.getByRole("link", { name: /^Sửa/ })).toHaveCount(0);
        await expect(
            milestones.getByRole("button", { name: "Sửa cột mốc Báp-têm" }),
        ).toBeVisible();

        // Core Team marks a milestone without approval (004 T035, plan D32).
        await page.goto(`/admin/people/${id}`);
        await page.getByRole("button", { name: "Thêm cột mốc" }).click();
        const form = page.getByRole("form", { name: "Thêm cột mốc" });
        await form.getByLabel("Cột mốc").selectOption({ label: "Báp-têm" });
        await form.getByLabel("Năm").fill("2020");
        await form.getByRole("button", { name: "Lưu cột mốc" }).click();
        await expect(form).toBeHidden();
        await expect(
            page
                .getByRole("region", { name: "Cột mốc" })
                .locator("[data-milestone-type]"),
        ).toHaveText(["Báp-têm"]);
        expect(
            queryLocal<{ type_code: string }>(
                `select type_code from public.milestones where person_id = '${id}'`,
            ).map((m) => m.type_code),
        ).toEqual(["baptized"]);
        await page.goto("/admin/settings/milestone-types");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        queryLocal(`delete from public.people where id = '${id}' returning id`);
    }

    await context.clearCookies();
    // Group leads do not open profiles at all (004 T021, plan D18).
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto(`/admin/people/${AN}`);
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("the Secretary does not mark milestones or edit their types (004 T035)", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto(`/admin/people/${AN}`);
    await expect(timeline(page)).toContainText("Baptism");
    await expect(
        timeline(page).getByRole("button", { name: /milestone/i }),
    ).toHaveCount(0);
    await page.goto("/admin/settings/milestone-types");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("the Head Unit is offered the milestone when someone moves away (004 T035)", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake T035 ${suffix()}`;
    const id = addPerson(name);
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people/${id}/edit`);
        await page.getByLabel("Status").selectOption("moved_away");
        await expect(
            page.getByLabel("Also add the milestone “Moved away”"),
        ).toBeChecked();
        // Sent for approval (T034); the milestone needs none (plan D32).
        await page.getByRole("button", { name: "Send for approval" }).click();
        await expect(page).toHaveURL(/done=sent/);
        expect(
            queryLocal<{ type_code: string }>(
                `select type_code from public.milestones where person_id = '${id}'`,
            ).map((m) => m.type_code),
        ).toEqual(["moved_out"]);
    } finally {
        queryLocal(`delete from public.people where id = '${id}' returning id`);
    }
});

test("each user reads their own milestones under My milestones (004 T035)", async ({
    page,
    context,
    baseURL,
}) => {
    // A group lead opens it from the menu and sees their own milestone, though not others'.
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin");
    const menu = page.getByRole("navigation", { name: "Admin menu" }).first();
    await openMenuSection(menu, "Self");
    await menu.getByRole("link", { name: "My milestones" }).click();
    await expect(page).toHaveURL(/\/admin\/my-milestones$/);
    await expect(page.locator("[data-my-milestone]")).toHaveText([
        /^24\/12\/2018 · Baptism/,
    ]);

    // The Deacon's record (An): three seeded milestones, oldest first, in Vietnamese, read
    // only here.
    await context.clearCookies();
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/my-milestones");
    await expect(page.locator("[data-my-milestone]")).toHaveText([
        /^2008 · Tin Chúa/,
        /^12\/04\/2009 · Báp-têm/,
        /^06\/2017 · Gia nhập Hội Thánh/,
    ]);
    await expect(
        page.getByRole("main").getByRole("button", { name: /Sửa|Xóa|Thêm/ }),
    ).toHaveCount(0);

    // No person record: told why nothing is shown.
    await context.clearCookies();
    await signInAs(context, fakeUsers.media, baseURL!);
    await page.goto("/admin/my-milestones");
    await expect(
        page.getByText("Your account is not linked to a person"),
    ).toBeVisible();
});
