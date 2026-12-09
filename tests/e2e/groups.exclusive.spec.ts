import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T012: ministries and small groups (spec US5). Exclusive: it adds a group and
// changes the fake Leader's role, which parallel tests rely on. Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
// Seed: the fake Leader's profile is linked to Lê Hoàng Long, Lead of the Hai Chau group.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const LONG = "bbbbbbbb-0000-4000-8000-000000000003";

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
        await page.goto("/admin/groups");
        await page.getByRole("link", { name: "Add group" }).click();
        await page.getByLabel("Kind").selectOption("small_group");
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

        // The list: lead, count, filter by kind.
        await page.goto("/admin/groups?kind=small_group");
        const row = page.locator("[data-group]").filter({ hasText: group });
        await expect(row).toContainText("Small group · 2 members");
        await expect(row).toContainText(`Lead: Fake T012 Lead ${tag}`);
        await page.goto("/admin/groups?kind=ministry");
        await expect(page.getByText(group)).toHaveCount(0);

        // A group with people cannot be archived; take them out first.
        await page.goto("/admin/groups?kind=small_group");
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
        await expect(page.getByText("This group is archived")).toBeVisible();
        // Archived: nobody can be added, and it leaves the list.
        await expect(
            page.getByRole("region", { name: "Add a person" }),
        ).toHaveCount(0);
        await expect(
            page.getByText("Use the group again to add people."),
        ).toBeVisible();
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

test("a Leader sees their group's members, and loses them when no longer Lead", async ({
    browser,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    const leaderContext = await browser.newContext();
    const secretaryContext = await browser.newContext();
    try {
        const leader = await leaderContext.newPage();
        await signInAs(leaderContext, fakeUsers.leader, baseURL!);
        await leader.goto("/admin/groups");
        await leader
            .getByRole("link", { name: "Hai Chau group (fake)" })
            .click();
        await expect(
            leader
                .getByRole("region", { name: "Members" })
                .locator("[data-member]"),
        ).toHaveCount(4);
        // Viewing only: no role controls.
        await expect(leader.getByRole("combobox")).toHaveCount(0);
        await leader.goto("/admin/groups/new");
        await expect(leader).toHaveURL(/\/admin\/forbidden$/);

        // The Secretary makes Long a plain member.
        const secretary = await secretaryContext.newPage();
        await signInAs(secretaryContext, fakeUsers.secretary, baseURL!);
        await secretary.goto(`/admin/groups/${HAI_CHAU}`);
        // A choice made before the page has loaded its JavaScript is not saved: try
        // again until the warning shows that it was.
        await expect(async () => {
            await secretary
                .getByLabel("Role of Lê Hoàng Long")
                .selectOption("member");
            await expect(secretary.getByRole("note")).toHaveText(
                "This group has no lead. Choose someone as Lead below.",
                { timeout: 2_000 },
            );
        }).toPass();
        await expect(secretary.getByLabel("Role of Lê Hoàng Long")).toHaveValue(
            "member",
        );

        // The Leader's next page load: the group is gone.
        await leader.goto("/admin/groups");
        await expect(leader.getByRole("status")).toHaveText("No groups");
        await leader.goto(`/admin/groups/${HAI_CHAU}`);
        await expect(
            leader.getByRole("heading", {
                name: "This page could not be found.",
            }),
        ).toBeVisible();
    } finally {
        // Back to the seed: drop the rows made here, Long is Lead again.
        queryLocal(
            `delete from public.group_members where group_id = '${HAI_CHAU}' and person_id = '${LONG}' and created_at >= '${now}' returning id`,
        );
        queryLocal(
            `update public.group_members set ended_on = null where group_id = '${HAI_CHAU}' and person_id = '${LONG}' and role = 'lead' returning id`,
        );
        await leaderContext.close();
        await secretaryContext.close();
    }
});
