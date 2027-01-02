import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Departments and cell groups (spec-structure.md 3.2): Head Unit, Core Team and System
// admin manage them, Staff only view. Exclusive: it adds a group and changes seeded
// groups, which parallel tests rely on. Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
// Seed: two cell groups.
const SON_TRA = "dddddddd-0000-4000-8000-000000000002";
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";

function addPerson(name: string): string {
    return queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
    )[0].id;
}

/** The last row of the members list: type the name, pick the person, choose the role. */
async function addToGroup(page: Page, name: string, role: string) {
    const add = page
        .getByRole("region", { name: /^Members/ })
        .getByRole("form", { name: /^Add a member to/ });
    await add.getByLabel("Find a person by name").fill(name);
    await add.getByRole("option", { name }).click();
    await add.getByLabel("Role").selectOption({ label: role });
    await add.getByRole("button", { name: "Add to group" }).click();
    await expect(add.getByRole("status")).toHaveText(`${name} was added.`);
    // Ready for the next person.
    await expect(add.getByLabel("Find a person by name")).toHaveValue("");
    await expect(
        page.getByRole("region", { name: /^Members/ }).getByRole("link", {
            name,
        }),
    ).toBeVisible();
}

test("the Head Unit creates a cell group, adds a lead and a member, and archives it once empty", async ({
    page,
    context,
    baseURL,
}) => {
    const group = `Fake T012 group ${tag}`;
    const lead = addPerson(`Fake T012 Lead ${tag}`);
    const member = addPerson(`Fake T012 Member ${tag}`);
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        // From the list of cell groups, the new one is a cell group already.
        await page.goto("/admin/groups");
        await page
            .getByRole("navigation", { name: "Filter by kind" })
            .getByRole("link", { name: "Cell groups" })
            .click();
        await expect(page).toHaveURL(/\?kind=small_group$/);
        await page.getByRole("link", { name: "Add ministry" }).click();
        await expect(page.getByRole("combobox", { name: "Kind" })).toHaveValue(
            "small_group",
        );
        await page.getByLabel("Name in Vietnamese").fill(group);
        await page.getByRole("button", { name: "Create ministry" }).click();
        await expect(page.getByRole("heading", { name: group })).toBeVisible();

        // No lead yet: warned.
        await expect(page.getByRole("note")).toHaveText(
            "This group has no lead. Choose someone as Lead below.",
        );
        await addToGroup(page, `Fake T012 Lead ${tag}`, "Lead");
        await addToGroup(page, `Fake T012 Member ${tag}`, "Member");
        await expect(page.getByRole("note")).toHaveCount(0);

        // One list: kind, lead, count; filtered by kind.
        await page.goto("/admin/groups");
        const table = page.getByRole("table", { name: "Ministries" });
        await expect(
            table.getByRole("columnheader", {
                name: `${group} Cell group 2 members`,
            }),
        ).toBeVisible();
        await expect(
            table.getByRole("cell", { name: `Fake T012 Lead ${tag} Lead` }),
        ).toBeVisible();
        // Old addresses still work.
        await page.goto("/admin/departments");
        await expect(page).toHaveURL(/\/admin\/groups\?kind=ministry$/);
        await expect(page.locator("[data-group]").first()).toBeVisible();
        await expect(page.getByText(group)).toHaveCount(0);

        // A group with people cannot be archived; take them out first.
        await page.goto("/admin/groups");
        await page.getByRole("link", { name: group }).click();
        await expect(
            page.getByRole("heading", { level: 1, name: group }),
        ).toBeVisible();
        const groupPage = page.url();
        await page.getByRole("link", { name: "Edit information" }).click();
        await expect(
            page.getByRole("button", { name: "Archive group" }),
        ).toBeDisabled();
        await page.goto(groupPage);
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
                    .getByRole("region", { name: /^Members/ })
                    .getByRole("link", { name }),
            ).toHaveCount(0);
        }
        // They now show as past members.
        await expect(
            page.getByRole("region", { name: "Past members" }),
        ).toContainText(`Fake T012 Lead ${tag} · Lead`);

        await page.getByRole("link", { name: "Edit information" }).click();
        await page.getByRole("button", { name: "Archive group" }).click();
        await expect(
            page.getByRole("button", { name: "Use group again" }),
        ).toBeVisible();
        await page.goto(groupPage);
        await expect(
            page.getByText("This group is archived: it takes no new members."),
        ).toBeVisible();
        // Archived: nobody can be added, and it leaves the list.
        await expect(
            page.getByRole("form", { name: /^Add a member to/ }),
        ).toHaveCount(0);
        await page.goto("/admin/groups");
        await expect(page.getByText(group)).toHaveCount(0);
        await page.goto("/admin/groups?archived=1");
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

test("Staff view groups but do not change them", async ({
    page,
    context,
    baseURL,
}) => {
    const media = queryLocal<{ id: string }>(
        "select id from public.groups where name_en = 'Media Team'",
    )[0].id;
    await signInAs(context, fakeUsers.leader, baseURL!);
    for (const list of ["/admin/groups", "/admin/groups?kind=small_group"]) {
        await page.goto(list);
        await expect(page.locator("[data-group]").first()).toBeVisible();
        await expect(
            page.getByRole("link", { name: "Add ministry" }),
        ).toHaveCount(0);
        // The columns show the people, without the field to add one.
        await expect(page.getByRole("columnheader").first()).toBeVisible();
        await expect(page.getByRole("combobox")).toHaveCount(0);
    }
    for (const group of [media, HAI_CHAU]) {
        await page.goto(`/admin/groups/${group}`);
        await expect(
            page.getByRole("region", { name: /^Members/ }),
        ).toBeVisible();
        await expect(
            page.getByRole("region", { name: "Information" }),
        ).toBeVisible();
        await expect(
            page.getByRole("form", { name: /^Add a member to/ }),
        ).toHaveCount(0);
        await expect(
            page.getByRole("link", { name: "Edit information" }),
        ).toHaveCount(0);
        await expect(page.getByRole("button", { name: /^Delete/ })).toHaveCount(
            0,
        );
        await expect(page.getByRole("combobox")).toHaveCount(0);
    }
    await page.goto("/admin/groups/new");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("a person may be in any number of cell groups", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake T037 Person ${tag}`;
    const person = addPerson(name);
    // Seeded straight into the database (no signed-in user): already in Sơn Trà.
    queryLocal(
        `insert into public.group_members (group_id, person_id, role) values ('${SON_TRA}', '${person}', 'member') returning id`,
    );
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/groups/${HAI_CHAU}`);
        await addToGroup(page, name, "Member");
        // Again, with the keyboard only: already in, so only the role changes.
        const add = page.getByRole("form", { name: /^Add a member to/ });
        await add.getByLabel("Find a person by name").fill(name);
        await expect(add.getByRole("option", { name })).toContainText(
            "(already in this group)",
        );
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await expect(add.getByRole("status")).toContainText(
            "their role will change",
        );
        await add.getByLabel("Role").selectOption({ label: "Deputy" });
        await add.getByRole("button", { name: "Add to group" }).click();
        await expect(
            page
                .locator("[data-member]:visible")
                .filter({ hasText: name })
                .getByRole("combobox"),
        ).toHaveValue("deputy");
        // A name nobody has.
        await add.getByLabel("Find a person by name").fill(`Nobody ${tag}`);
        await expect(add.getByRole("status")).toHaveText(
            "No one found with this name.",
        );
        await expect(
            add.getByRole("button", { name: "Add to group" }),
        ).toBeDisabled();
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from public.group_members where person_id = '${person}' and ended_on is null`,
            )[0].n,
        ).toBe(2);
    } finally {
        queryLocal(
            `delete from public.people where id = '${person}' returning id`,
        );
    }
});

test("the lists show one column per group, and people are added at its foot", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake column ${tag}`;
    const person = addPerson(name);
    const media = queryLocal<{ id: string }>(
        "select id from public.groups where name_en = 'Media Team'",
    )[0].id;
    /** Adds through the field of one column; the name then shows in exactly `groups`. */
    async function addInColumn(group: string, groups: string[]) {
        const table = page.getByRole("table");
        const form = page.getByRole("form", {
            name: `Add a member to ${group}`,
        });
        await expect(form.getByLabel("Role")).toHaveCount(0);
        await form.getByLabel("Find a person by name").fill(name);
        await form.getByRole("option", { name }).click();
        await form.getByLabel("Role").selectOption({ label: "Deputy" });
        await form.getByRole("button", { name: "Add to group" }).click();
        await expect(form.getByRole("status")).toHaveText(`${name} was added.`);
        // The headings of the columns this person is now in.
        await expect
            .poll(() =>
                table
                    .getByRole("cell", { name: `${name} Deputy` })
                    .evaluateAll((cells) =>
                        cells.map((td) => {
                            const cell = td as HTMLTableCellElement;
                            return cell.closest("table")!.tHead!.rows[0].cells[
                                cell.cellIndex
                            ].textContent;
                        }),
                    ),
            )
            .toEqual(groups.map((g) => expect.stringContaining(g) as unknown));
    }
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto("/admin/groups");
        await addInColumn("Media Team", ["Media Team"]);
        await addInColumn("Hai Chau group (fake)", [
            "Media Team",
            "Hai Chau group (fake)",
        ]);
        expect(
            queryLocal<{ group_id: string }>(
                `select group_id from public.group_members where person_id = '${person}' and role = 'deputy' and ended_on is null`,
            )
                .map((r) => r.group_id)
                .sort(),
        ).toEqual([media, HAI_CHAU].sort());

        // A phone: one block per group, with the same field.
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(page.getByRole("table")).toHaveCount(0);
        await expect(
            page.getByRole("form", {
                name: "Add a member to Hai Chau group (fake)",
            }),
        ).toBeVisible();
    } finally {
        queryLocal(
            `delete from public.people where id = '${person}' returning id`,
        );
    }
});

test("meeting times for departments and cell groups", async ({
    page,
    context,
    baseURL,
}) => {
    const media = queryLocal<{ id: string }>(
        "select id from public.groups where name_en = 'Media Team'",
    )[0].id;

    async function setMeeting(
        groupId: string,
        day: string,
        from: string,
        to: string,
    ) {
        await page.goto(`/admin/groups/${groupId}/edit`);
        const form = page.getByRole("form", { name: "Group details" });
        await form.getByLabel("Day").selectOption({ label: day });
        await form.getByLabel("Starts at", { exact: true }).fill(from);
        await form.getByLabel("Ends at", { exact: true }).fill(to);
        await form.getByRole("button", { name: "Save" }).click();
        // Saving goes back to the group page, which shows the new time.
        await expect(page).toHaveURL(
            new RegExp(`/admin/groups/${groupId}(\\?done=saved)?$`),
        );
        await expect(page.locator('[data-info="Meets"] dd')).toHaveText(
            `${day} ${from}–${to}`,
        );
    }

    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        // An incomplete time is refused on the form.
        await page.goto(`/admin/groups/${media}/edit`);
        const form = page.getByRole("form", { name: "Group details" });
        await form.getByLabel("Day").selectOption({ label: "Saturday" });
        await form.getByRole("button", { name: "Save" }).click();
        await expect(
            form.getByText(
                "Choose the day, start and end, or leave all three empty.",
            ),
        ).toBeVisible();

        await setMeeting(media, "Saturday", "18:00", "20:00");
        await setMeeting(HAI_CHAU, "Friday", "19:30", "21:00");
    } finally {
        queryLocal(
            `update public.groups set meeting_weekday = null, meeting_start = null, meeting_end = null where id in ('${media}', '${HAI_CHAU}') returning id`,
        );
    }
});

test("a department is added and deleted in Ministries; one with history stays", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake department ${Date.now()}`;
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/groups");
    await page.getByRole("link", { name: "Thêm mục vụ" }).click();
    await expect(page.getByRole("combobox", { name: "Loại" })).toHaveValue(
        "ministry",
    );
    await page.getByLabel("Tên tiếng Việt").fill(name);
    await page.getByRole("button", { name: "Tạo mục vụ" }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();

    const remove = async (group: string) => {
        await page.getByRole("button", { name: `Xoá ${group}` }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Xoá" })
            .click();
    };
    await remove(name);
    await expect(
        page.getByRole("status").filter({ hasText: "Đã xoá." }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/groups/);
    // Next.js keeps the pages just left in the document, hidden.
    await expect(page.locator("[data-group]:visible").first()).toBeVisible();
    await expect(
        page.locator("[data-group]:visible").filter({ hasText: name }),
    ).toHaveCount(0);

    // Media Team has members: refused, with the way out.
    const media = queryLocal<{ id: string }>(
        "select id from public.groups where name_en = 'Media Team'",
    )[0].id;
    await page.goto(`/admin/groups/${media}`);
    const title = await page.getByRole("heading", { level: 1 }).innerText();
    await remove(title);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "không xoá được",
    );
    expect(
        queryLocal<{ n: number }>(
            "select count(*)::int as n from public.groups where name_en = 'Media Team'",
        )[0].n,
    ).toBe(1);
});
