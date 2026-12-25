import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    findUserId,
    profileStatus,
} from "./helpers/test-users";

// Edit and remove users (Settings → Users, System admin only). Each test changes its own
// throwaway Leader account, so desktop and mobile run in parallel. The "last user manager"
// rule needs the seeded managers changed: see last-manager.exclusive.spec.ts.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

/** The menu link to the user list: present in the sidebar markup on every screen size. */
const usersMenuLink = (page: Page) =>
    page.locator("aside nav a[href='/admin/users']");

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
        "public.user_responsibilities",
    ]);

    await theirs.close();
    await deleteTestUser(email);
});

test("removing a user ends their session; they can no longer sign in", async ({
    page,
    browser,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`edit-remove-${testInfo.project.name}`);
    const id = await createTestUser(email);

    const theirs = await browser.newContext();
    await signInAs(theirs, { email, id }, baseURL!);
    const theirPage = await theirs.newPage();
    await theirPage.goto("/admin/account");
    await expect(
        theirPage.getByRole("heading", { name: "Personal information" }),
    ).toBeVisible();

    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(`/admin/users/${id}`);

    // Cancelling the confirmation changes nothing.
    await page.getByRole("button", { name: "Remove user" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Remove Test Person from the admin?");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await profileStatus(id)).toBe("active");

    await page.getByRole("button", { name: "Remove user" }).click();
    await dialog.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);
    await expect(page.getByText("User removed.")).toBeVisible();
    // Other tests' throwaway accounts share the name: look for this one's link.
    await expect(page.locator(`a[href="/admin/users/${id}"]`)).toHaveCount(0);
    expect(await profileStatus(id)).toBeUndefined();
    expect(await findUserId(email)).toBeUndefined();

    // Their next action signs them out.
    await theirPage.getByLabel("Full name").fill("Should Not Save");
    await theirPage.getByRole("button", { name: "Save" }).click();
    await expect(theirPage).toHaveURL(/\/admin\/login\?error=not_invited$/);
    await theirPage.goto("/admin");
    await expect(theirPage).toHaveURL(/\/admin\/login$/);

    // The audit log keeps who removed them.
    const removed = queryLocal<{ actor_id: string }>(
        `select actor_id from audit.log
         where table_name = 'public.profiles' and record_id = '${id}'
           and action = 'delete'`,
    );
    expect(removed).toEqual([{ actor_id: fakeUsers.sysadmin.id }]);
    await theirs.close();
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
    const form = page.getByRole("form", { name: "Access" });
    await expect(form.getByLabel("Position")).toHaveValue("staff");
    await expect(form.getByLabel("System admin")).not.toBeChecked();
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
                name: "Page not found",
            }),
        ).toBeVisible();
    }
});

for (const key of ["pastoral", "deacon"] as const) {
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

// A sub-admin (Vietnamese account) manages users, but never stands above a System admin.
// The database refuses it too: supabase/tests/17-sub-admin.test.sql.
test.describe("as sub-admin", () => {
    test.beforeEach(async ({ context, baseURL }) => {
        await signInAs(context, fakeUsers.subAdmin, baseURL!);
    });

    test("edits and removes a user, without being offered System admin", async ({
        page,
    }, testInfo) => {
        const email = fakeEmail(`edit-subadmin-${testInfo.project.name}`);
        const id = await createTestUser(email);
        await page.goto(`/admin/users/${id}`);
        await expect(page.getByLabel("Quản trị viên phụ")).toBeVisible();
        await expect(page.getByLabel("Quản trị hệ thống")).toHaveCount(0);
        await page.getByLabel("Họ tên").fill("Test Person Edited");
        await page.getByRole("button", { name: "Lưu thay đổi" }).click();
        await expect(page.getByRole("main").getByRole("status")).toHaveText(
            /^Đã lưu/,
        );

        await page.getByRole("button", { name: "Xóa người dùng" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Xóa", exact: true })
            .click();
        await expect(page).toHaveURL(/\/admin\/users$/);
        expect(await profileStatus(id)).toBeUndefined();
    });

    test("a System admin's page is read-only", async ({ page }) => {
        await page.goto(`/admin/users/${fakeUsers.sysadmin.id}`);
        await expect(page.getByRole("note")).toContainText(
            "Chỉ Quản trị hệ thống mới sửa hoặc xóa được tài khoản này.",
        );
        await expect(page.getByLabel("Họ tên")).toHaveCount(0);
        await expect(
            page.getByRole("button", { name: "Xóa người dùng" }),
        ).toHaveCount(0);
    });

    test("cannot invite a System admin", async ({ page }) => {
        await page.goto("/admin/users/invite");
        await expect(page.getByLabel("Quản trị viên phụ")).toBeVisible();
        await expect(page.getByLabel("Quản trị hệ thống")).toHaveCount(0);
    });
});
