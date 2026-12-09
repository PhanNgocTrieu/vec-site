import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    profileStatus,
} from "./helpers/test-users";

// 001 T023: edit and disable users (spec US2; plan section 4.2). Each test changes its own
// throwaway Leader account, so desktop and mobile run in parallel. The "last user manager"
// rule needs the seeded managers changed: see last-manager.exclusive.spec.ts.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

/** The menu link to the user list: present in the sidebar markup on every screen size. */
const usersMenuLink = (page: Page) =>
    page.locator("aside nav a[href='/admin/users']");

async function bannedUntil(id: string): Promise<string | null> {
    const res = await fetch(
        `${process.env.SUPABASE_URL}/auth/v1/admin/users/${id}`,
        {
            headers: {
                apikey: process.env.SUPABASE_SECRET_KEY!,
                Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`,
            },
        },
    );
    const user = (await res.json()) as { banned_until?: string | null };
    return user.banned_until ?? null;
}

test("a new responsibility changes the person's menu at their next page load", async ({
    page,
    browser,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`edit-menu-${testInfo.project.name}`);
    const id = await createTestUser(email);

    // The Leader is signed in, in another browser.
    const theirs = await browser.newContext();
    await signInAs(theirs, { email, id }, baseURL!);
    const theirPage = await theirs.newPage();
    await theirPage.goto("/admin");
    await expect(usersMenuLink(theirPage)).toHaveCount(0);

    // The System admin opens the user from the list and edits them.
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(`/admin/users/${id}`);
    await expect(
        page.getByRole("heading", { name: "Test Person" }),
    ).toBeVisible();
    await expect(page.getByLabel("Position")).toHaveValue("leader");
    await page.getByLabel("Full name").fill("Test Person Edited");
    // Personnel (code staff), not Deacon: users.spec.ts checks the exact list of Deacons.
    await page.getByLabel("Position").selectOption({ label: "Personnel" });
    await page.getByLabel("System admin").check();
    await page.getByLabel("Evangelist").check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
        /^Saved\./,
    );
    await expect(
        page.getByRole("heading", { name: "Test Person Edited" }),
    ).toBeVisible();

    // Their open page still shows the old menu; the next load shows the new one.
    await theirPage.reload();
    await expect(usersMenuLink(theirPage)).toHaveCount(1);
    await theirPage.goto("/admin/users");
    await expect(
        theirPage.getByRole("heading", { name: "Users" }),
    ).toBeVisible();

    // Removing it again takes the right away at the next load.
    await page.getByLabel("System admin").uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
        /^Saved\./,
    );
    await theirPage.reload();
    await expect(theirPage).toHaveURL(/\/admin\/forbidden$/);

    // Every change is in the audit log, made by the System admin.
    const rows = queryLocal<{ table_name: string }>(
        `select table_name from audit.log
         where record_id like '${id}%' and actor_id = '${fakeUsers.sysadmin.id}'
         order by id`,
    );
    expect(rows.map((r) => r.table_name)).toEqual([
        "public.profiles",
        "public.user_responsibilities",
        "public.user_titles",
        "public.user_responsibilities",
    ]);

    await theirs.close();
    await deleteTestUser(email);
});

test("disabling signs the person out at their next action; enabling lets them back in", async ({
    page,
    browser,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`edit-disable-${testInfo.project.name}`);
    const id = await createTestUser(email);

    const theirs = await browser.newContext();
    await signInAs(theirs, { email, id }, baseURL!);
    const theirPage = await theirs.newPage();
    await theirPage.goto("/admin/account");
    await expect(
        theirPage.getByRole("heading", { name: "My account" }),
    ).toBeVisible();

    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(`/admin/users/${id}`);

    // Cancelling the confirmation changes nothing.
    await page.getByRole("button", { name: "Disable account" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Disable Test Person?");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await profileStatus(id)).toBe("active");

    await page.getByRole("button", { name: "Disable account" }).click();
    await dialog.getByRole("button", { name: "Disable" }).click();
    await expect(
        page.getByRole("button", { name: "Enable account" }),
    ).toBeVisible();
    await expect(page.getByRole("main")).toContainText("Disabled");
    expect(await profileStatus(id)).toBe("disabled");
    expect(await bannedUntil(id)).not.toBeNull();

    // Their next action signs them out.
    await theirPage.getByLabel("Full name").fill("Should Not Save");
    await theirPage.getByRole("button", { name: "Save" }).click();
    await expect(theirPage).toHaveURL(/\/admin\/login\?error=disabled$/);
    await theirPage.goto("/admin");
    await expect(theirPage).toHaveURL(/\/admin\/login$/);

    // Enabling returns them to active and lifts the ban: they can sign in again.
    await page.getByRole("button", { name: "Enable account" }).click();
    await expect(
        page.getByRole("button", { name: "Disable account" }),
    ).toBeVisible();
    expect(await profileStatus(id)).toBe("active");
    expect(await bannedUntil(id)).toBeNull();
    await signInAs(theirs, { email, id }, baseURL!);
    await theirPage.goto("/admin");
    await expect(
        theirPage.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    const actions = queryLocal<{ status: string }>(
        `select new_data->>'status' as status from audit.log
         where table_name = 'public.profiles' and record_id = '${id}'
           and actor_id = '${fakeUsers.sysadmin.id}'
         order by id`,
    );
    expect(actions.map((a) => a.status)).toEqual(["disabled", "active"]);

    await theirs.close();
    await deleteTestUser(email);
});

test("an invited account that is enabled again goes back to Invited", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`edit-invited-${testInfo.project.name}`);
    const id = await createTestUser(email, { status: "invited" });
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(`/admin/users/${id}`);
    await page.getByRole("button", { name: "Disable account" }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Disable" })
        .click();
    await page.getByRole("button", { name: "Enable account" }).click();
    await expect(
        page.getByRole("button", { name: "Disable account" }),
    ).toBeVisible();
    expect(await profileStatus(id)).toBe("invited");
    await deleteTestUser(email);
});

test("the list opens the edit page, which shows the current assignments", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/users");
    await page
        .locator("[data-user-name]:visible")
        .getByRole("link", {
            name: "Fake Staff No Responsibility",
            exact: true,
        })
        .click();
    await expect(page).toHaveURL(
        `/admin/users/${fakeUsers.staffNoResponsibility.id}`,
    );
    await expect(
        page.getByRole("heading", {
            level: 1,
            name: "Fake Staff No Responsibility",
        }),
    ).toBeVisible();
    // Next keeps the previous page (the list, with its own "Position" filter) hidden in
    // the document after a client-side navigation: look inside the edit form only.
    const form = page.getByRole("form", { name: "Access and titles" });
    await expect(form.getByLabel("Position")).toHaveValue("staff");
    await expect(form.getByLabel("Deacon")).toBeChecked();
    await expect(form.getByLabel("Full-time Staff")).toBeChecked();
    await expect(form.getByLabel("Ordained Pastor")).not.toBeChecked();
    await expect(form.getByLabel("Media")).not.toBeChecked();
});

test("validation and unknown users", async ({ page, context, baseURL }) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(`/admin/users/${fakeUsers.leader.id}`);
    await page.getByLabel("Full name").fill("   ");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Enter the name.")).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveAttribute(
        "aria-invalid",
        "true",
    );

    for (const id of ["not-a-uuid", "aaaaaaaa-0000-4000-8000-0000000000ff"]) {
        // The admin page streams, so a production build answers 200 with noindex, not
        // 404 (Next streaming guide, "The HTTP contract"); the dev server answers 404.
        await page.goto(`/admin/users/${id}`);
        await expect(
            page.getByRole("heading", {
                name: "This page could not be found.",
            }),
        ).toBeVisible();
    }
});

for (const key of ["deacon", "secretary"] as const) {
    test(`${key} cannot open the edit page`, async ({
        page,
        context,
        baseURL,
    }) => {
        await signInAs(context, fakeUsers[key], baseURL!);
        await page.goto(`/admin/users/${fakeUsers.leader.id}`);
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        await expect(page.getByLabel("Full name")).toHaveCount(0);
    });
}
