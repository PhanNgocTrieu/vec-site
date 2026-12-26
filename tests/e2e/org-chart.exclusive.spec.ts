import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Editing the people of the org chart, list by list. Exclusive: the Core Team has one leader,
// so making someone else the leader changes the seeded one for a moment (put back afterwards).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const PERSON = `Fake Chart ${tag}`;
const SEEDED_LEADER = "abababab-0000-4000-8000-000000000003";

const list = (page: Page, name: string) =>
    page.getByRole("region", { name, exact: true });
const row = (page: Page, where: string, name: string) =>
    list(page, where).locator("[data-org-person]").filter({ hasText: name });

async function add(page: Page, where: string, name: string, title = "") {
    await list(page, where)
        .getByRole("button", { name: `Add a person: ${where}` })
        .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Person" }).fill(name);
    await dialog.getByLabel("Title (optional)").fill(title);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row(page, where, name)).toBeVisible();
}

test("Head Unit, Core Team and departments are edited as lists under the chart", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    try {
        await page.goto("/admin/leaders");

        // Head Unit: an empty name is refused; add by typing, change, remove.
        await list(page, "Head Unit")
            .getByRole("button", { name: "Add a person: Head Unit" })
            .click();
        await page
            .getByRole("dialog")
            .getByRole("button", { name: "Save" })
            .click();
        await expect(page.getByText("Type a name.")).toBeVisible();
        await page.keyboard.press("Escape");
        await add(page, "Head Unit", `${PERSON} HU`, "Fake title");
        await expect(row(page, "Head Unit", `${PERSON} HU`)).toContainText(
            "Senior Pastor · Fake title",
        );
        await row(page, "Head Unit", `${PERSON} HU`)
            .getByRole("button", { name: `Edit: ${PERSON} HU` })
            .click();
        await page.getByRole("dialog").getByLabel("Title (optional)").fill("");
        await page
            .getByRole("dialog")
            .getByRole("combobox", { name: "Person" })
            .fill(`${PERSON} HU2`);
        await page
            .getByRole("dialog")
            .getByRole("button", { name: "Save" })
            .click();
        const renamed = row(page, "Head Unit", `${PERSON} HU2`);
        await expect(renamed).toBeVisible();
        await expect(renamed).not.toContainText("Fake title");
        // Head Unit has no leader to mark.
        await expect(
            list(page, "Head Unit").locator("[data-leader]"),
        ).toHaveCount(0);
        await expect(
            list(page, "Head Unit").getByRole("button", { name: /leader/i }),
        ).toHaveCount(0);
        await renamed
            .getByRole("button", { name: `Remove: ${PERSON} HU2` })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Remove" })
            .click();
        await expect(renamed).toHaveCount(0);

        // Core Team: the leader is in the list, highlighted; a new one replaces them.
        const leaders = list(page, "Core Team").locator("[data-leader]");
        await expect(leaders).toHaveCount(1);
        await expect(leaders).toContainText("Core Team Leader");
        await add(page, "Core Team", `${PERSON} CT`);
        await row(page, "Core Team", `${PERSON} CT`)
            .getByRole("button", {
                name: `Make Core Team Leader: ${PERSON} CT`,
            })
            .click();
        await expect(leaders).toHaveCount(1);
        await expect(leaders).toContainText(`${PERSON} CT`);

        // A department: a member from the suggestions keeps the link to their record.
        await add(page, "Worship Team", "Ngô Quốc Bảo", `Fake ${tag}`);
        expect(
            queryLocal(
                `select a.person_id, r.chart_level from public.leader_assignments a
                 join public.church_roles r on r.id = a.role_id
                 where a.title = 'Fake ${tag}'`,
            ),
        ).toEqual([
            {
                person_id: "bbbbbbbb-0000-4000-8000-000000000013",
                chart_level: "department",
            },
        ]);

        await expect(row(page, "Worship Team", "Ngô Quốc Bảo")).toBeVisible();
        await expect(page.locator("[data-org-chart]")).not.toContainText(
            PERSON,
        );
    } finally {
        queryLocal(
            `delete from public.leader_assignments
             where person_other like '${PERSON}%' or title = 'Fake ${tag}' returning id`,
        );
        queryLocal(
            `update public.leader_assignments set role_id =
                (select id from public.church_roles where chart_level = 'core_leader')
             where id = '${SEEDED_LEADER}' returning id`,
        );
    }
});
