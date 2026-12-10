import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T016: export and erase a person on request (spec US8, plan D13; members.erase).
// Exclusive: it adds a person with a household, a group membership, a milestone, a board
// term and a pastoral note ("Fake T016"), then erases it.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const NAME = `Fake T016 Person ${tag}`;
const HOUSEHOLD = `Fake T016 household ${tag}`;
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";

function addPerson(): string {
    const [{ id }] = queryLocal<{ id: string }>(
        `with h as (
             insert into public.households (name, address) values ('${HOUSEHOLD}', '9 Đường Giả')
             returning id
         )
         insert into public.people (full_name, faith, activity, phone, household_id, household_relation, consent_on)
         select '${NAME}', 'believer', 'active', '0900 016 016', h.id, 'head', current_date from h
         returning id`,
    );
    queryLocal(
        `insert into public.group_members (group_id, person_id, role) values ('${HAI_CHAU}', '${id}', 'member') returning id`,
    );
    queryLocal(
        `insert into public.milestones (person_id, type_code, occurred_on, precision)
         values ('${id}', 'baptized', '2020-05-01', 'day') returning id`,
    );
    queryLocal(
        `insert into public.board_terms (board_role_id, person_id, started_on, ended_on)
         select r.id, '${id}', '2019-01-01', '2019-12-31' from public.board_roles r
         where r.name_en = 'Deacon / Core Team' returning id`,
    );
    queryLocal(
        `insert into public.pastoral_notes (person_id, author_id, visited_on, body)
         values ('${id}', '${fakeUsers.deacon.id}', '2026-01-02', 'Fake T016 secret note') returning id`,
    );
    return id;
}

test("System admin downloads the record, a wrong name erases nothing, the right name erases it", async ({
    page,
    context,
    baseURL,
}) => {
    const id = addPerson();
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);

        // The export: record, household, groups, milestones, board terms; no notes.
        const res = await context.request.get(`/admin/people/${id}/export`);
        expect(res.status()).toBe(200);
        expect(res.headers()["content-disposition"]).toBe(
            `attachment; filename="person-${id}.json"`,
        );
        const body = await res.text();
        expect(body).not.toContain("Fake T016 secret note");
        const data = JSON.parse(body);
        expect(data.person.full_name).toBe(NAME);
        expect(data.household).toEqual({
            name: HOUSEHOLD,
            address: "9 Đường Giả",
            relation: "head",
        });
        expect(data.groups).toHaveLength(1);
        expect(data.groups[0].role).toBe("member");
        expect(data.milestones[0].type).toBe("baptized");
        expect(data.board_terms[0].role_en).toBe("Deacon / Core Team");

        // The profile offers the download link and the erase button.
        await page.goto(`/admin/people/${id}`);
        const section = page.getByRole("region", { name: "Data request" });
        await expect(
            section.getByRole("link", { name: "Download record" }),
        ).toHaveAttribute("href", `/admin/people/${id}/export`);

        // A wrong name erases nothing.
        await section.getByRole("button", { name: "Erase on request" }).click();
        const dialog = page.getByRole("alertdialog");
        await dialog.getByLabel(/Type the full name/).fill("Someone Else");
        await dialog.getByRole("button", { name: "Erase for good" }).click();
        await expect(dialog.getByRole("alert")).toHaveText(
            "The name does not match. Nothing was erased.",
        );
        expect(
            queryLocal(`select id from public.people where id = '${id}'`),
        ).toHaveLength(1);

        // The right name (extra spaces are fine) erases it.
        await dialog.getByLabel(/Type the full name/).fill(`  ${NAME} `);
        await dialog.getByRole("button", { name: "Erase for good" }).click();
        await expect(page).toHaveURL(/\/admin\/people(\?done=erased)?$/);
        await expect(
            page.getByRole("main").getByText("Record erased."),
        ).toBeVisible();
        expect(
            queryLocal(`select id from public.people where id = '${id}'`),
        ).toHaveLength(0);
        expect(
            queryLocal(
                `select id from public.pastoral_notes where body = 'Fake T016 secret note'`,
            ),
        ).toHaveLength(0);

        // The audit log keeps one line, without the person's details.
        await page.goto("/admin/audit-log?action=erase");
        const entry = page.locator("[data-audit-entry]").first();
        await expect(entry).toContainText("Erased on request");
        await expect(entry).toContainText("(record erased on request");
        await expect(page.locator("main")).not.toContainText(NAME);
    } finally {
        queryLocal(`delete from public.people where id = '${id}' returning id`);
        queryLocal(
            `delete from public.households where name = '${HOUSEHOLD}' returning id`,
        );
    }
});

test("the Secretary has neither button, and the export route answers 403", async ({
    page,
    context,
    baseURL,
}) => {
    const id = addPerson();
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto(`/admin/people/${id}`);
        await expect(page.getByRole("heading", { name: NAME })).toBeVisible();
        await expect(
            page.getByRole("region", { name: "Data request" }),
        ).toHaveCount(0);
        await expect(
            page.getByRole("button", { name: "Erase on request" }),
        ).toHaveCount(0);
        const res = await context.request.get(`/admin/people/${id}/export`);
        expect(res.status()).toBe(403);
    } finally {
        queryLocal(`delete from public.people where id = '${id}' returning id`);
        queryLocal(
            `delete from public.households where name = '${HOUSEHOLD}' returning id`,
        );
    }
});
