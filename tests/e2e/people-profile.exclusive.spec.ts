import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T010: the profile page, milestones and milestone types (spec US2, US4). Exclusive:
// it adds a person and a milestone type, which would change what parallel tests count.
// Everything made here is named "Fake T010 …" and removed afterwards.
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
    baseURL,
}) => {
    const name = `Fake T010 ${suffix()}`;
    const typeEn = `Fake T010 type ${suffix()}`;
    const id = addPerson(name);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);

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
        await page.goto("/admin/settings/milestone-types");
        const add = page.getByRole("form", { name: "Add a milestone type" });
        await add.getByLabel("Name in English").fill(typeEn);
        await add.getByLabel("Name in Vietnamese").fill(`${typeEn} (vi)`);
        await add.getByRole("button", { name: "Add type" }).click();
        await expect(page.getByText(`${typeEn} (vi)`)).toBeVisible();

        await page.goto(`/admin/people/${id}`);
        await addMilestone(page, typeEn, { year: "1960" });
        await page.goto("/admin/settings/milestone-types");
        await page.getByRole("button", { name: `Archive ${typeEn}` }).click();
        await expect(
            page.getByRole("button", { name: `Use ${typeEn} again` }),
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
        queryLocal(`delete from public.people where id = '${id}' returning id`);
        queryLocal(
            `delete from public.milestone_types where name_en = '${typeEn}' returning code`,
        );
    }
});

test("a Deacon sees the profile without edit buttons; a group lead does not open it", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto(`/admin/people/${AN}`);
    await expect(
        page.getByRole("heading", { name: "Nguyễn Văn An", level: 1 }),
    ).toBeVisible();
    // The Deacon's language is Vietnamese.
    await expect(page.getByRole("region", { name: "Cột mốc" })).toContainText(
        "Báp-têm",
    );
    await expect(page.getByRole("link", { name: /^Sửa/ })).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: /Sửa|Xóa|Thêm/ }),
    ).toHaveCount(0);
    await page.goto("/admin/settings/milestone-types");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);

    await context.clearCookies();
    // Group leads do not open profiles at all (004 T021, plan D18).
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto(`/admin/people/${AN}`);
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});
