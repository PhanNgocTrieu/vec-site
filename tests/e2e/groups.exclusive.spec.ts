import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T012: ministries and small groups (spec US5); T021: Core Team's edit scope.
// Exclusive: it adds a group and changes seeded groups, which parallel tests rely on.
// Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
// Seed: a small group (reports to the Core Team Leader).
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";

function addPerson(name: string): string {
    return queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
    )[0].id;
}

async function addToGroup(page: Page, name: string, role: string) {
    const add = page.getByRole("region", { name: "Add a person" });
    await add.getByLabel("Find a person by name").fill(name);
    await add.getByRole("button", { name: "Find" }).click();
    await add.getByRole("button", { name: `Choose ${name}` }).click();
    await add.getByLabel("Role").selectOption({ label: role });
    await add.getByRole("button", { name: "Add to group" }).click();
    await expect(
        page.getByRole("region", { name: "Members" }).getByRole("link", {
            name,
        }),
    ).toBeVisible();
}

test("the Secretary creates a small group, adds a lead and a member, and archives it once empty", async ({
    page,
    context,
    baseURL,
}) => {
    const group = `Fake T012 group ${tag}`;
    const lead = addPerson(`Fake T012 Lead ${tag}`);
    const member = addPerson(`Fake T012 Member ${tag}`);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        // From Cell groups, the new group is a small group already (004 T030).
        await page.goto("/admin/cell-groups");
        await page.getByRole("link", { name: "Add group" }).click();
        await expect(page.getByLabel("Kind")).toHaveValue("small_group");
        await page.getByLabel("Name in Vietnamese").fill(group);
        await page.getByRole("button", { name: "Create group" }).click();
        await expect(page.getByRole("heading", { name: group })).toBeVisible();

        // No lead yet: warned.
        await expect(page.getByRole("note")).toHaveText(
            "This group has no lead. Choose someone as Lead below.",
        );
        await addToGroup(page, `Fake T012 Lead ${tag}`, "Lead");
        await addToGroup(page, `Fake T012 Member ${tag}`, "Member");
        await expect(page.getByRole("note")).toHaveCount(0);

        // The list: lead, count; Cell groups and Departments are separate lists.
        await page.goto("/admin/cell-groups");
        const row = page.locator("[data-group]").filter({ hasText: group });
        await expect(row).toContainText("2 members");
        await expect(row).toContainText(`Lead: Fake T012 Lead ${tag}`);
        await page.goto("/admin/departments");
        await expect(page.getByText(group)).toHaveCount(0);

        // A group with people cannot be archived; take them out first.
        await page.goto("/admin/cell-groups");
        await page.getByRole("link", { name: group }).click();
        await expect(
            page.getByRole("button", { name: "Archive group" }),
        ).toBeDisabled();
        for (const name of [
            `Fake T012 Lead ${tag}`,
            `Fake T012 Member ${tag}`,
        ]) {
            await page
                .getByRole("button", { name: `Remove ${name} from the group` })
                .click();
            await page
                .getByRole("button", { name: "Remove", exact: true })
                .click();
            await expect(
                page
                    .getByRole("region", { name: "Members" })
                    .getByRole("link", { name }),
            ).toHaveCount(0);
        }
        // They now show as past members.
        await expect(
            page.getByRole("region", { name: "Past members" }),
        ).toContainText(`Fake T012 Lead ${tag} · Lead`);

        await page.getByRole("button", { name: "Archive group" }).click();
        // Since T029 the Secretary also sees the comments, closed on archived groups.
        await expect(
            page.getByText("This group is archived: it takes no new members."),
        ).toBeVisible();
        // Archived: nobody can be added, and it leaves the list.
        await expect(
            page.getByRole("region", { name: "Add a person" }),
        ).toHaveCount(0);
        await expect(
            page.getByText("Use the group again to add people."),
        ).toBeVisible();
        await page.goto("/admin/cell-groups");
        await expect(page.getByText(group)).toHaveCount(0);
        await page.goto("/admin/cell-groups?archived=1");
        await expect(page.getByText(group)).toBeVisible();
    } finally {
        queryLocal(
            `delete from public.people where id in ('${lead}', '${member}') returning id`,
        );
        queryLocal(
            `delete from public.groups where name_vi = '${group}' returning id`,
        );
    }
});

test("Core Team edits the ministries reporting to them and only views other groups (T021)", async ({
    page,
    context,
    baseURL,
}) => {
    // Seed: Media Team reports to Nguyễn Văn An (the deacon@ account, Vietnamese),
    // Worship Team to another Core Team member, small groups to the Core Team Leader.
    const id = (nameEn: string) =>
        queryLocal<{ id: string }>(
            `select id from public.groups where name_en = '${nameEn}'`,
        )[0].id;
    const media = id("Media Team");
    const worship = id("Worship Team");
    const [{ description }] = queryLocal<{ description: string | null }>(
        `select description from public.groups where id = '${media}'`,
    );
    const text = `Fake T021 description ${tag}`;
    try {
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await page.goto("/admin/departments");
        // Adding groups stays with groups.manage.
        await expect(page.getByRole("link", { name: "Thêm nhóm" })).toHaveCount(
            0,
        );

        // Their own ministry: details (without the kind) and members.
        await page.goto(`/admin/groups/${media}`);
        const form = page.getByRole("form", { name: "Thông tin nhóm" });
        await expect(form).toBeVisible();
        await expect(form.getByLabel("Loại")).toHaveCount(0);
        await expect(
            page.getByRole("region", { name: "Thêm người", exact: true }),
        ).toBeVisible();
        await expect(async () => {
            await form.getByLabel("Mô tả").fill(text);
            await form.getByRole("button", { name: "Lưu" }).click();
            await expect(form.getByText("Đã lưu.")).toBeVisible({
                timeout: 2_000,
            });
        }).toPass();
        expect(
            queryLocal<{ description: string }>(
                `select description from public.groups where id = '${media}'`,
            )[0].description,
        ).toBe(text);

        // Another Core Team member's ministry and a small group: viewing only.
        for (const group of [worship, HAI_CHAU]) {
            await page.goto(`/admin/groups/${group}`);
            await expect(
                page.getByRole("region", { name: "Thành viên", exact: true }),
            ).toBeVisible();
            await expect(
                page.getByRole("form", { name: "Thông tin nhóm" }),
            ).toHaveCount(0);
            await expect(
                page.getByRole("region", { name: "Thêm người", exact: true }),
            ).toHaveCount(0);
            await expect(page.getByRole("combobox")).toHaveCount(0);
        }
        await page.goto("/admin/groups/new");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        queryLocal(
            `update public.groups set description = ${description === null ? "null" : `'${description}'`} where id = '${media}' returning id`,
        );
    }
});

test("one cell group per person: a second one is refused, and older rows are listed (T037)", async ({
    page,
    context,
    baseURL,
}) => {
    const SON_TRA = "dddddddd-0000-4000-8000-000000000002";
    const name = `Fake T037 Person ${tag}`;
    const person = addPerson(name);
    // Seeded straight into the database (no signed-in user): already in Sơn Trà.
    queryLocal(
        `insert into public.group_members (group_id, person_id, role) values ('${SON_TRA}', '${person}', 'member') returning id`,
    );
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto(`/admin/groups/${HAI_CHAU}`);
        const add = page.getByRole("region", { name: "Add a person" });
        await add.getByLabel("Find a person by name").fill(name);
        await add.getByRole("button", { name: "Find" }).click();
        await add.getByRole("button", { name: `Choose ${name}` }).click();
        await add.getByRole("button", { name: "Add to group" }).click();
        await expect(add.getByRole("alert")).toHaveText(
            "This person is already in the cell group Son Tra group (fake). Each person is in one cell group only: take them out of that group first.",
        );
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from public.group_members where group_id = '${HAI_CHAU}' and person_id = '${person}'`,
            )[0].n,
        ).toBe(0);

        // A row like those from before the limit (written with no signed-in user, so not
        // checked) shows on Cell groups.
        queryLocal(
            `insert into public.group_members (group_id, person_id, role) values ('${HAI_CHAU}', '${person}', 'member') returning id`,
        );
        await page.goto("/admin/cell-groups");
        const over = page.getByRole("region", {
            name: "People over the group limits",
        });
        await expect(over.getByRole("listitem")).toContainText(
            `${name}: In more than one cell group (Hai Chau group (fake), Son Tra group (fake))`,
        );
        await page.goto("/admin/departments");
        await expect(
            page.getByRole("region", { name: "People over the group limits" }),
        ).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.people where id = '${person}' returning id`,
        );
    }
});
