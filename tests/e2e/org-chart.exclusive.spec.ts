import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Editing the people on the org chart. Exclusive: the Core Team has one leader, so making
// someone else the leader changes the seeded one for a moment (put back afterwards).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const PERSON = `Fake Chart ${tag}`;
const SEEDED_LEADER = "abababab-0000-4000-8000-000000000003";

const block = (page: Page, name: string) =>
    page.getByRole("region", { name, exact: true });
const box = (page: Page, name: string) =>
    page.getByRole("group", { name, exact: true });
const nameIn = (page: Page, where: string, name: string) =>
    box(page, where).getByRole("button", {
        name: `Edit: ${name}`,
        exact: true,
    });

/** "+" of a block or a ministry, filled in and saved. */
async function add(
    page: Page,
    unit: string,
    name: string,
    { role, title = "" }: { role?: string; title?: string } = {},
) {
    await page
        .getByRole("button", { name: `Add a person: ${unit}`, exact: true })
        .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Person" }).fill(name);
    if (role) await dialog.getByLabel("Role").selectOption({ label: role });
    await dialog.getByLabel("Title (optional)").fill(title);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);
}

test("people are added, changed, ordered and removed on the chart itself", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    const dialog = page.getByRole("dialog");
    const save = dialog.getByRole("button", { name: "Save" });
    try {
        await page.goto("/admin/leaders");

        // Head Unit: an empty name is refused; the role chosen is the box it lands in.
        await page
            .getByRole("button", { name: "Add a person: Head Unit" })
            .click();
        await save.click();
        await expect(page.getByText("Type a name.")).toBeVisible();
        await page.keyboard.press("Escape");
        const COWORKER = "Co-worker Pastor";
        await add(page, "Head Unit", `${PERSON} A`, {
            role: COWORKER,
            title: "Fake title",
        });
        await add(page, "Head Unit", `${PERSON} B`, { role: COWORKER });
        await expect(box(page, COWORKER)).toContainText("Fake title");
        const mine = box(page, COWORKER)
            .locator("[data-org-person]")
            .filter({ hasText: PERSON });
        await expect(mine).toHaveText([/ A/, / B/]);

        // Order: B goes before A.
        await nameIn(page, COWORKER, `${PERSON} B`).click();
        // Head Unit has no leader to mark.
        await expect(dialog.getByRole("checkbox")).toHaveCount(0);
        await dialog
            .getByRole("button", { name: `Move up: ${PERSON} B` })
            .click();
        // It is first now: nothing above it.
        await expect(
            dialog.getByRole("button", { name: `Move up: ${PERSON} B` }),
        ).toBeDisabled();
        await page.keyboard.press("Escape");
        await expect(mine).toHaveText([/ B/, / A/]);

        // Change the name, then remove.
        await nameIn(page, COWORKER, `${PERSON} A`).click();
        await dialog
            .getByRole("combobox", { name: "Person" })
            .fill(`${PERSON} C`);
        await dialog.getByLabel("Title (optional)").fill("");
        await save.click();
        await expect(dialog).toHaveCount(0);
        await expect(mine).toHaveText([/ B$/, / C$/]);
        await nameIn(page, COWORKER, `${PERSON} C`).click();
        await dialog
            .getByRole("button", { name: `Remove: ${PERSON} C` })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Remove" })
            .click();
        await expect(mine).toHaveText([/ B$/]);
        await expect(dialog).toHaveCount(0);

        // Core Team: a new leader replaces the one before, who stays in the team.
        const before = await box(page, "Core Team Leader")
            .locator("[data-org-person]")
            .innerText();
        await add(page, "Core Team", `${PERSON} CT`, {
            role: "Core Team Leader",
        });
        await expect(
            box(page, "Core Team Leader").locator("[data-org-person]"),
        ).toHaveText([`${PERSON} CT`]);
        await expect(block(page, "Core Team")).toContainText(before);

        // A ministry: a member from the suggestions keeps the link to their record.
        await add(page, "Worship Team", "Ngô Quốc Bảo", {
            title: `Fake ${tag}`,
        });
        await expect(
            nameIn(page, "Worship Team", "Ngô Quốc Bảo").first(),
        ).toBeVisible();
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
