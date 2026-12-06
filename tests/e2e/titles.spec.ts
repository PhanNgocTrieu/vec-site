import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { createTestUser, deleteTestUser } from "./helpers/test-users";

// 001 T024: title management (spec US2; plan section 4.2). Each test adds its own titles,
// named per project, and deletes them at the end, so desktop and mobile run in parallel.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

/** A title row in the list. Next keeps the previous page hidden in the document: visible only. */
const row = (page: Page, name: string) =>
    page.locator("[data-title]:visible").filter({
        has: page.locator("[data-title-name]", {
            hasText: new RegExp(`^${name}$`),
        }),
    });

/** A form field. The previous page (for example the add form) may still be in the document, hidden. */
const field = (page: Page, label: string) =>
    page.getByLabel(label, { exact: true }).filter({ visible: true });

async function addTitle(page: Page, nameEn: string, nameVi: string) {
    // A failed earlier run may have left this title behind.
    queryLocal(
        `delete from public.user_titles where title_id in
             (select id from public.titles where name_en = '${nameEn}') returning title_id`,
    );
    queryLocal(
        `delete from public.titles where name_en = '${nameEn}' returning id`,
    );
    await page.goto("/admin/titles");
    await page.getByRole("link", { name: "Add a title" }).click();
    await field(page, "Name in English").fill(nameEn);
    await field(page, "Name in Vietnamese").fill(nameVi);
    await page.getByRole("button", { name: "Add title" }).click();
    await expect(page.getByRole("status")).toHaveText(
        "Title added at the end of the list.",
    );
    await expect(row(page, nameEn)).toHaveCount(1);
}

async function deleteTitle(page: Page, name: string) {
    await page.goto("/admin/titles");
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Delete" })
        .click();
    await expect(row(page, name)).toHaveCount(0);
}

test.beforeEach(async ({ context, baseURL }) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
});

test("add, rename, reorder, hide and delete a title", async ({
    page,
}, testInfo) => {
    const name = `E2E Elder ${testInfo.project.name}`;
    const renamed = `E2E Senior Elder ${testInfo.project.name}`;
    queryLocal(
        `delete from public.titles where name_en = '${renamed}' returning id`,
    );
    await addTitle(page, name, `Trưởng lão E2E ${testInfo.project.name}`);

    // Added last, held by nobody, with a generated code.
    await expect(row(page, name)).toContainText("Nobody holds it");
    const [{ id, code }] = queryLocal<{ id: string; code: string }>(
        `select id, code from public.titles where name_en = '${name}'`,
    );
    expect(code).toMatch(/^e_e_elder_(desktop|mobile)(_[a-z]+)?$/);
    // The first title cannot move further up.
    await expect(
        page.getByRole("button", { name: "Move Senior Pastor up" }),
    ).toBeDisabled();

    // Move a second title of this test above the first one. Only one project moves
    // titles, and only its own pair: other tests add, rename and delete titles meanwhile.
    if (testInfo.project.name === "desktop") {
        const second = `${name} Two`;
        await addTitle(page, second, `Trưởng lão E2E hai`);
        const ids = () =>
            page
                .locator("[data-title]:visible")
                .evaluateAll((els) =>
                    els.map((e) => e.getAttribute("data-title")),
                );
        const first = await row(page, name).getAttribute("data-title");
        const two = await row(page, second).getAttribute("data-title");
        expect((await ids()).indexOf(two)).toBeGreaterThan(
            (await ids()).indexOf(first),
        );
        await page.getByRole("button", { name: `Move ${second} up` }).click();
        await expect
            .poll(async () => {
                const now = await ids();
                return now.indexOf(two) < now.indexOf(first);
            })
            .toBe(true);
        await deleteTitle(page, second);
    }

    // Rename (with an abbreviation).
    await page.getByRole("link", { name: `Edit ${name}` }).click();
    await expect(field(page, "Name in English")).toHaveValue(name);
    await field(page, "Name in English").fill(renamed);
    await field(page, "Vietnamese abbreviation (optional)").fill("TL");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status")).toHaveText("Title saved.");
    await expect(row(page, renamed)).toContainText("TL");

    // Hide, then show again.
    await page.getByRole("button", { name: `Hide ${renamed}` }).click();
    await expect(row(page, renamed)).toContainText("Hidden");
    await page.getByRole("button", { name: `Show ${renamed}` }).click();
    await expect(row(page, renamed)).not.toContainText("Hidden");

    // Cancelling the confirmation keeps it; confirming deletes it.
    await page.getByRole("button", { name: `Delete ${renamed}` }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Cancel" })
        .click();
    await expect(row(page, renamed)).toHaveCount(1);
    await deleteTitle(page, renamed);

    // Every step is in the audit log, by the System admin. (By id: codes are reused by
    // later runs once the title is deleted.)
    const actions = queryLocal<{ action: string }>(
        `select action from audit.log
         where table_name = 'public.titles' and record_id = '${id}'
           and actor_id = '${fakeUsers.sysadmin.id}'
         order by id`,
    ).map((r) => r.action);
    // Rename, hide and show; the move on desktop may renumber this title too.
    expect(actions[0]).toBe("insert");
    expect(actions.at(-1)).toBe("delete");
    expect(actions.slice(1, -1).every((a) => a === "update")).toBe(true);
    expect(actions.length - 2).toBeGreaterThanOrEqual(3);
});

test("a hidden title stays with its holder but is not offered to others", async ({
    page,
}, testInfo) => {
    const name = `E2E Hidden ${testInfo.project.name}`;
    const email = fakeEmail(`titles-holder-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await addTitle(page, name, `Ẩn E2E ${testInfo.project.name}`);

    // Give it to the throwaway user, then hide it.
    await page.goto(`/admin/users/${id}`);
    await page.getByLabel(name, { exact: true }).check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
        /^Saved\./,
    );
    await page.goto("/admin/titles");
    await expect(row(page, name)).toContainText("Held by 1 person");
    // Held: no delete button.
    await expect(
        page.getByRole("button", { name: `Delete ${name}` }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: `Hide ${name}` }).click();
    // Wait for the save: the name itself contains "Hidden", so check the button instead.
    await expect(
        page.getByRole("button", { name: `Show ${name}` }),
    ).toBeVisible();

    // The holder keeps it, marked hidden, and can keep it when saved again.
    await page.goto(`/admin/users/${id}`);
    const kept = page.getByLabel(`${name} (hidden)`, { exact: true });
    await expect(kept).toBeChecked();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
        /^Saved\./,
    );
    // Not offered to someone else, nor when inviting.
    await page.goto(`/admin/users/${fakeUsers.leader.id}`);
    await expect(page.getByLabel("Position")).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);
    await page.goto("/admin/users/invite");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);

    // Once nobody holds it, it can be deleted.
    await deleteTestUser(email);
    await deleteTitle(page, name);
});

test("form errors are clear", async ({ page }) => {
    await page.goto("/admin/titles/new");
    await page.getByRole("button", { name: "Add title" }).click();
    await expect(page.getByText("Enter the English name.")).toBeVisible();
    await expect(page.getByText("Enter the Vietnamese name.")).toBeVisible();
    await expect(field(page, "Name in English")).toHaveAttribute(
        "aria-invalid",
        "true",
    );

    for (const id of ["nope", "aaaaaaaa-0000-4000-8000-0000000000ff"]) {
        // The admin page streams, so a production build answers 200 with noindex, not
        // 404 (Next streaming guide, "The HTTP contract"); the dev server answers 404.
        await page.goto(`/admin/titles/${id}`);
        await expect(
            page.getByRole("heading", {
                name: "This page could not be found.",
            }),
        ).toBeVisible();
    }
});

test("each title shows both names and its abbreviation", async ({ page }) => {
    await page.goto("/admin/titles");
    await expect(row(page, "Senior Pastor")).toContainText(
        "Mục sư Quản nhiệm · MSQN",
    );
    // Seeded titles are held, so they cannot be deleted.
    await expect(
        page.getByRole("button", { name: "Delete Senior Pastor" }),
    ).toHaveCount(0);
});

for (const key of ["pastoral", "deacon"] as const) {
    test(`${key} cannot manage titles`, async ({ page, context, baseURL }) => {
        await context.clearCookies();
        await signInAs(context, fakeUsers[key], baseURL!);
        for (const path of ["/admin/titles", "/admin/titles/new"]) {
            await page.goto(path);
            await expect(page).toHaveURL(/\/admin\/forbidden$/);
        }
    });
}
