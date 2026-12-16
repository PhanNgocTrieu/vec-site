import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { openMenuSection } from "./helpers/admin-menu";

// 004 T023: My groups (spec US10, plan D18, D19). Exclusive: it changes the Hai Chau
// group and links the fake Treasurer account to a person record. Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: the fake Leader is Lê Hoàng Long (…03), lead of Hai Chau; Hoàng Gia Huy (…11) is
// its deputy; Mary Smith (…08) is in Son Tra, not Hai Chau; Võ Văn Dũng (…06) is in
// no cell group.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const LONG = "bbbbbbbb-0000-4000-8000-000000000003";
const HUY = "bbbbbbbb-0000-4000-8000-000000000011";
const DUNG = "bbbbbbbb-0000-4000-8000-000000000006";

test("the lead sees contact details, adds and removes a member, but not leads or deputies", async ({
    page,
    context,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    try {
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.goto("/admin");
        const menu = page
            .getByRole("navigation", { name: "Admin menu" })
            .first();
        await openMenuSection(menu, "Self");
        await menu.getByRole("link", { name: "My cell groups" }).click();
        await expect(page).toHaveURL(/\/admin\/my-cell-groups$/);
        const item = page.locator("[data-my-group]");
        await expect(item).toHaveCount(1);
        await expect(item).toContainText("Your role: Lead");
        await item.getByRole("link", { name: "Hai Chau group (fake)" }).click();

        const members = page.getByRole("region", {
            name: "Members",
            exact: true,
        });
        await expect(members.locator("[data-member]")).toHaveCount(4);
        await expect(
            members.getByRole("link", { name: "Phone: 0900 000 004" }),
        ).toHaveAttribute("href", "tel:0900000004");
        await expect(
            members.getByRole("link", {
                name: "Email: john.smith@vision-fake.test",
            }),
        ).toBeVisible();
        // Plain members only: no remove button for the lead or the deputy.
        await expect(
            members.getByRole("button", { name: /^Remove / }),
        ).toHaveCount(2);
        await expect(
            members.getByRole("button", {
                name: "Remove Hoàng Gia Huy from the group",
            }),
        ).toHaveCount(0);
        await expect(page.getByRole("combobox")).toHaveCount(0);

        // Someone already in another cell group cannot join (004 v1.6, T037).
        const add = page.getByRole("region", { name: "Add a person" });
        const choose = async (query: string, name: string) =>
            expect(async () => {
                await add.getByLabel("Find a person by name").fill(query);
                await add.getByRole("button", { name: "Find" }).click();
                await add
                    .getByRole("button", { name: `Choose ${name}` })
                    .click({ timeout: 2_000 });
            }).toPass();
        await choose("mary smith", "Mary Smith");
        await add.getByRole("button", { name: "Add to group" }).click();
        await expect(add.getByRole("alert")).toHaveText(
            "This person is already in the cell group Son Tra group (fake). Each person is in one cell group only: take them out of that group first.",
        );
        await expect(members.locator("[data-member]")).toHaveCount(4);

        // Someone in no cell group, found in the church list.
        await choose("vo van dung", "Võ Văn Dũng");
        await add.getByRole("button", { name: "Add to group" }).click();
        await expect(members.locator("[data-member]")).toHaveCount(5);
        await expect(members).toContainText("Võ Văn Dũng · Member");

        await members
            .getByRole("button", { name: "Remove Võ Văn Dũng from the group" })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Remove" })
            .click();
        await expect(members.locator("[data-member]")).toHaveCount(4);
        await expect(members).not.toContainText("Võ Văn Dũng");
        // History is kept: he joined and left today.
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from public.group_members where group_id = '${HAI_CHAU}' and person_id = '${DUNG}' and ended_on is not null`,
            )[0].n,
        ).toBe(1);
    } finally {
        queryLocal(
            `delete from public.group_members where group_id = '${HAI_CHAU}' and person_id = '${DUNG}' and created_at >= '${now}' returning id`,
        );
    }
});

test("a deputy views their group and may suggest changes, but adds and removes no one", async ({
    page,
    context,
    baseURL,
}) => {
    // The fake Treasurer has the group lead / deputy position and no person record: link
    // it to the deputy for this test (its language is Vietnamese).
    queryLocal(
        `update public.people set profile_id = '${fakeUsers.treasurer.id}' where id = '${HUY}' returning id`,
    );
    try {
        await signInAs(context, fakeUsers.treasurer, baseURL!);
        await page.goto("/admin/my-groups");
        await expect(page.locator("[data-my-group]")).toContainText(
            "Vai trò của bạn: Phó",
        );
        await page.goto(`/admin/my-groups/${HAI_CHAU}`);
        await expect(
            page.getByText(
                "Là Phó nhóm, bạn xem được nhóm và đề nghị sửa thông tin của thành viên. Thêm và bớt người do Trưởng nhóm làm.",
            ),
        ).toBeVisible();
        const members = page.getByRole("region", {
            name: "Thành viên",
            exact: true,
        });
        await expect(members.locator("[data-member]")).toHaveCount(4);
        await expect(members).toContainText("0900 000 004");
        await expect(page.getByRole("button", { name: /^Gỡ / })).toHaveCount(0);
        // Since T034 (plan D31) deputies suggest changes too.
        await expect(
            members.getByRole("link", { name: /^Đề nghị sửa thông tin/ }),
        ).toHaveCount(4);
        await expect(
            page.getByRole("region", { name: "Thêm người" }),
        ).toHaveCount(0);
    } finally {
        queryLocal(
            `update public.people set profile_id = null where id = '${HUY}' returning id`,
        );
    }
});

test("no longer lead: the group is gone on the next load; others cannot open the page", async ({
    browser,
    baseURL,
}) => {
    const leader = await browser.newContext();
    const deacon = await browser.newContext();
    try {
        const page = await leader.newPage();
        await signInAs(leader, fakeUsers.leader, baseURL!);
        await page.goto(`/admin/my-groups/${HAI_CHAU}`);
        await expect(
            page.getByRole("heading", { name: "Hai Chau group (fake)" }),
        ).toBeVisible();

        queryLocal(
            `update public.group_members set ended_on = current_date where group_id = '${HAI_CHAU}' and person_id = '${LONG}' and role = 'lead' and ended_on is null returning id`,
        );
        await page.goto("/admin/my-cell-groups");
        await expect(
            page.getByText(
                "You do not lead, help lead or supervise any cell group right now.",
            ),
        ).toBeVisible();
        await page.goto(`/admin/my-groups/${HAI_CHAU}`);
        await expect(
            page.getByRole("heading", {
                name: "Page not found",
            }),
        ).toBeVisible();

        // Core Team works on groups from the group pages, not the lead's page.
        const other = await deacon.newPage();
        await signInAs(deacon, fakeUsers.deacon, baseURL!);
        await other.goto(`/admin/my-groups/${HAI_CHAU}`);
        await expect(other).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        queryLocal(
            `update public.group_members set ended_on = null where group_id = '${HAI_CHAU}' and person_id = '${LONG}' and role = 'lead' returning id`,
        );
        await leader.close();
        await deacon.close();
    }
});

// 004 T031 (US10 v1.5, plan D30): My cell groups and My departments, PIC and Care.
test("Core Team sees the group they lead (PIC) and the ministries reporting to them (Care)", async ({
    page,
    context,
    baseURL,
}) => {
    // Seed: deacon@ (Vietnamese) is Nguyễn Văn An, lead of Sơn Trà; Media Team and
    // Translation Team report to him.
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/my-cell-groups");
    const pic = page.getByRole("region", { name: "Đảm nhiệm (PIC)" });
    await expect(pic.locator("[data-my-group]")).toHaveCount(1);
    await expect(pic).toContainText("Vai trò của bạn: Trưởng");
    await expect(
        page.getByRole("region", { name: "Giám sát (Care)" }),
    ).toHaveCount(0);

    await page.goto("/admin/my-departments");
    await expect(
        page.getByRole("region", { name: "Đảm nhiệm (PIC)" }),
    ).toHaveCount(0);
    const care = page.getByRole("region", { name: "Giám sát (Care)" });
    await expect(care.getByRole("link")).toHaveText([
        "Ban Thông Dịch",
        "Ban Truyền Thông",
    ]);
    // A Care group opens the group page, where Core Team edits it.
    await care.getByRole("link", { name: "Ban Truyền Thông" }).click();
    await expect(page).toHaveURL(/\/admin\/groups\/[0-9a-f-]+$/);
    await expect(
        page.getByRole("form", { name: "Thông tin nhóm" }),
    ).toBeVisible();
});

test("an account without groups has no My cell groups or My departments", async ({
    page,
    context,
    baseURL,
}) => {
    // The fake Media account has no person record.
    await signInAs(context, fakeUsers.media, baseURL!);
    await page.goto("/admin");
    const menu = page.getByRole("navigation", { name: "Admin menu" }).first();
    await expect(menu.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(
        menu.getByRole("link", { name: /^My (cell groups|departments)$/ }),
    ).toHaveCount(0);
    await page.goto("/admin/my-departments");
    await expect(
        page.getByText("Your account is not linked to a person"),
    ).toBeVisible();
});
