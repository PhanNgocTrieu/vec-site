import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { createTestUser, deleteTestUser } from "./helpers/test-users";

// 004 T015: System admin links an admin account to a person record (spec US2, plan D14).
// A group lead's scope comes from that link: once linked, the lead sees their group.
// Exclusive: it adds a group, two people and an account, removed afterwards ("Fake T015").
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const LEAD = `Fake T015 Lead ${tag}`;
const MEMBER = `Fake T015 Member ${tag}`;
const GROUP = `Fake T015 group ${tag}`;

test("System admin links a group lead's account; the lead then sees their group; the Secretary cannot link", async ({
    browser,
    baseURL,
}) => {
    const email = fakeEmail(`t015-lead-${tag}`);
    const account = await createTestUser(email);
    const [{ id: lead }] = queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${LEAD}', 'believer') returning id`,
    );
    const [{ id: member }] = queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith, phone) values ('${MEMBER}', 'believer', '0900 015 015') returning id`,
    );
    const [{ id: group }] = queryLocal<{ id: string }>(
        `insert into public.groups (kind, name_en, name_vi) values ('small_group', '${GROUP}', '${GROUP}') returning id`,
    );
    queryLocal(
        `insert into public.group_members (group_id, person_id, role, started_on) values ('${group}', '${lead}', 'lead', '2026-01-01'), ('${group}', '${member}', 'member', '2026-01-01') returning id`,
    );
    const admin = await browser.newContext();
    const leadContext = await browser.newContext();
    const secretary = await browser.newContext();
    try {
        // Not linked yet: the lead sees no group.
        const leadPage = await leadContext.newPage();
        await signInAs(leadContext, { email, id: account }, baseURL!);
        await leadPage.goto("/admin/my-cell-groups");
        await expect(leadPage.locator("[data-my-group]")).toHaveCount(0);

        // System admin links the account on the profile.
        const page = await admin.newPage();
        await signInAs(admin, fakeUsers.sysadmin, baseURL!);
        await page.goto(`/admin/people/${lead}`);
        const section = page.getByRole("region", { name: "Admin account" });
        await section
            .getByLabel("Link an admin account")
            .selectOption({ value: account });
        await section.getByRole("button", { name: "Link" }).click();
        await expect(section.locator("[data-linked-account]")).toHaveText(
            "Linked to the account Test Person.",
        );
        await expect(
            page.getByRole("region", { name: "Details" }),
        ).toContainText("Has an admin account");

        // One account, one person: it is no longer offered on another profile.
        await page.goto(`/admin/people/${member}`);
        const options = page
            .getByRole("region", { name: "Admin account" })
            .getByLabel("Link an admin account")
            .locator("option");
        await expect(options.filter({ hasText: /^Fake Media$/ })).toHaveCount(
            1,
        );
        expect(
            await options.evaluateAll((os) =>
                os.map((o) => o.getAttribute("value")),
            ),
        ).not.toContain(account);

        // The Users page names the person record.
        await page.goto("/admin/users");
        await expect(
            page.locator("[data-user-person]:visible", { hasText: LEAD }),
        ).toHaveText(`Person record: ${LEAD}`);

        // The lead now sees their group and its member.
        await leadPage.goto("/admin/my-cell-groups");
        await expect(leadPage.locator("[data-my-group]")).toContainText(GROUP);
        await leadPage.goto(`/admin/my-groups/${group}`);
        await expect(leadPage.locator("[data-member]")).toHaveCount(2);
        await expect(leadPage.getByRole("main")).toContainText("0900 015 015");

        // The Secretary sees the profile but no link section.
        const other = await secretary.newPage();
        await signInAs(secretary, fakeUsers.secretary, baseURL!);
        await other.goto(`/admin/people/${lead}`);
        await expect(
            other.getByRole("heading", { level: 1, name: LEAD }),
        ).toBeVisible();
        await expect(
            other.getByRole("region", { name: "Admin account" }),
        ).toHaveCount(0);

        // Unlinking (with a confirmation) takes the group away from the lead.
        await page.goto(`/admin/people/${lead}`);
        await page
            .getByRole("region", { name: "Admin account" })
            .getByRole("button", { name: "Unlink" })
            .click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Unlink" })
            .click();
        await expect(
            page
                .getByRole("region", { name: "Admin account" })
                .getByLabel("Link an admin account"),
        ).toBeVisible();
        await leadPage.goto("/admin/my-cell-groups");
        await expect(leadPage.locator("[data-my-group]")).toHaveCount(0);
    } finally {
        // People first: their group memberships go with them, then the group can go.
        queryLocal(
            `delete from public.people where id in ('${lead}', '${member}') returning id`,
        );
        queryLocal(
            `delete from public.groups where id = '${group}' returning id`,
        );
        await deleteTestUser(email);
        await admin.close();
        await leadContext.close();
        await secretary.close();
    }
});
