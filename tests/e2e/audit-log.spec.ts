import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { createTestUser, deleteTestUser } from "./helpers/test-users";

// 001 T025: audit log page (spec US4; plan sections 3.4, 3.5). Other tests write to the log
// at the same time, so these tests look for their own entries by unique names.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const entries = (page: Page) => page.locator("[data-audit-entry]:visible");
const entry = (page: Page, text: string) =>
    entries(page).filter({ hasText: text });

test("changes from inviting, editing and the title list show in the log", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Date.now()}`;
    const invited = `Audit Invitee ${tag}`;
    const inviteEmail = fakeEmail(`audit-invite-${testInfo.project.name}`);
    const edited = `Audit Edited ${tag}`;
    const title = `Audit Title ${tag}`;
    await deleteTestUser(inviteEmail);
    const editId = await createTestUser(
        fakeEmail(`audit-edit-${testInfo.project.name}`),
    );
    await signInAs(context, fakeUsers.sysadmin, baseURL!);

    // T022: invite.
    await page.goto("/admin/users/invite");
    await page.getByLabel("Full name").fill(invited);
    await page.getByLabel("Email").fill(inviteEmail);
    await page.getByLabel("Position").selectOption({
        label: "Group lead / deputy",
    });
    await page.getByLabel("Media").check();
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByRole("status")).toContainText(inviteEmail);

    // T023: edit someone.
    await page.goto(`/admin/users/${editId}`);
    await page.getByLabel("Full name").fill(edited);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
        /^Saved\./,
    );

    // T024: add a title.
    await page.goto("/admin/titles/new");
    await page.getByLabel("Name in English").fill(title);
    await page.getByLabel("Name in Vietnamese").fill(`Thử ${tag}`);
    await page.getByRole("button", { name: "Add title" }).click();
    await expect(page.getByRole("status")).toHaveText(
        "Title added at the end of the list.",
    );

    await page.goto("/admin/audit-log");
    await expect(
        page.getByRole("heading", { name: "Audit log" }),
    ).toBeVisible();

    const invitedRow = entry(page, `User: ${invited}`);
    await expect(invitedRow).toHaveCount(1);
    await expect(invitedRow).toContainText("Fake System Admin");
    await expect(invitedRow).toContainText("Added");
    await expect(entry(page, `Responsibility: ${invited}: Media`)).toHaveCount(
        1,
    );

    // The edit: only the changed field, before and after.
    const editedRow = entry(page, `User: ${edited}`).filter({
        hasText: "Changed",
    });
    await expect(editedRow).toHaveCount(1);
    await editedRow.getByText("Show 1 field").click();
    const change = editedRow.getByRole("row", { name: /full_name/ });
    await expect(change).toContainText("Test Person");
    await expect(change).toContainText(edited);

    await expect(entry(page, `Title list: ${title}`)).toContainText("Added");

    // Clean up: the log keeps the entries (it is append-only).
    await deleteTestUser(inviteEmail);
    await deleteTestUser(fakeEmail(`audit-edit-${testInfo.project.name}`));
    queryLocal(
        `delete from public.titles where name_en = '${title}' returning id`,
    );
});

test("filters by person, action, data and dates", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    // The Deacon reads the log in Vietnamese.
    await page.goto("/admin/audit-log");
    await expect(
        page.getByRole("heading", { name: "Nhật ký thao tác" }),
    ).toBeVisible();

    await page.getByLabel("Hành động").selectOption({ label: "Thêm" });
    // Users are always in the log (the seed adds them); titles only after a title changes.
    await page.getByLabel("Dữ liệu").selectOption({ label: "Người dùng" });
    await page.getByRole("button", { name: "Lọc" }).click();
    await expect(page).toHaveURL(/action=insert/);
    await expect(page).toHaveURL(/table=public\.profiles/);
    await expect(entries(page).first()).toBeVisible();
    for (const text of await entries(page).allTextContents()) {
        expect(text).toContain("Thêm");
        expect(text).toContain("Người dùng:");
    }

    // By person: the System admin.
    await page.goto("/admin/audit-log");
    await page
        .getByLabel("Người thực hiện")
        .selectOption({ label: "Fake System Admin" });
    await page.getByRole("button", { name: "Lọc" }).click();
    await expect(page).toHaveURL(new RegExp(`actor=${fakeUsers.sysadmin.id}`));
    await expect(entries(page).first()).toBeVisible();
    for (const text of await entries(page).allTextContents()) {
        expect(text).toContain("Fake System Admin");
    }

    // Dates: nothing is logged in the future; the seed is logged today (Vietnam time).
    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date());
    await page.goto("/admin/audit-log?from=2999-01-01");
    await expect(page.getByText("Không có mục nào khớp bộ lọc.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Bỏ lọc" })).toBeVisible();
    await page.goto(`/admin/audit-log?from=${today}&to=${today}`);
    await expect(entries(page).first()).toBeVisible();
    await expect(page.getByLabel("Từ ngày")).toHaveValue(today);

    // Unknown values are ignored.
    await page.goto("/admin/audit-log?action=truncate&table=auth.users");
    await expect(page.getByRole("link", { name: "Bỏ lọc" })).toHaveCount(0);
});

test("paging: older entries and back to the newest", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    const [{ newest, total }] = queryLocal<{ newest: number; total: number }>(
        "select max(id)::int as newest, count(*)::int as total from audit.log",
    );

    // Starting below the newest id: the link back to the newest page shows.
    await page.goto(`/admin/audit-log?before=${newest}`);
    await expect(
        page.getByRole("link", { name: "← Newest entries" }),
    ).toBeVisible();
    const ids = async () =>
        (
            await entries(page).evaluateAll((els) =>
                els.map((e) => Number(e.getAttribute("data-audit-entry"))),
            )
        ).filter(Boolean);
    expect(Math.max(...(await ids()))).toBeLessThan(newest);

    await page.goto("/admin/audit-log");
    await expect(entries(page).first()).toBeVisible();
    // Other tests add entries meanwhile: the log only grows, so this holds once it is true.
    if (total > 50) {
        await expect(entries(page)).toHaveCount(50);
        // 50 per page: the older page continues below the last id shown.
        const lastShown = Math.min(...(await ids()));
        await page.getByRole("link", { name: "Older entries →" }).click();
        await expect(page).toHaveURL(/before=\d+/);
        await expect(entries(page).first()).toBeVisible();
        expect(Math.max(...(await ids()))).toBeLessThan(lastShown);
    }
});

for (const key of ["leader", "treasurer", "media"] as const) {
    test(`${key} cannot open the audit log`, async ({
        page,
        context,
        baseURL,
    }) => {
        await signInAs(context, fakeUsers[key], baseURL!);
        await page.goto("/admin/audit-log");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        await expect(page.locator("[data-audit-entry]")).toHaveCount(0);
    });
}

// 004 T005: entries follow the reader's permissions. The seed logs people and pastoral notes.
test("member entries are named; pastoral note entries only for carers", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/audit-log?table=public.people");
    await expect(entry(page, "Person: Đặng Đức Đạt").first()).toBeVisible();
    const tableFilter = page.getByLabel("Data");
    await expect(
        tableFilter.getByRole("option", { name: "Person", exact: true }),
    ).toHaveCount(1);
    await expect(
        tableFilter.getByRole("option", { name: /Pastoral note/ }),
    ).toHaveCount(0);

    // A System admin asking for note entries by URL gets the unfiltered page, without them.
    await page.goto("/admin/audit-log?table=public.pastoral_notes");
    await expect(
        entries(page).filter({ hasText: "Pastoral note" }),
    ).toHaveCount(0);

    await context.clearCookies();
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto("/admin/audit-log?table=public.pastoral_notes");
    await expect(
        entry(page, "Pastoral note (text not logged): Phạm Thị Hoa"),
    ).toHaveCount(1);
});
