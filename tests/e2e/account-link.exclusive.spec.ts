import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { createTestUser, deleteTestUser } from "./helpers/test-users";

// Every account has a member record: one made from the account until System admin links it
// to the real member; the user then edits that record on /admin/account. Exclusive: it adds a person and an account, removed
// afterwards ("Fake T015").
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const PERSON = `Fake T015 Person ${tag}`;

test("System admin links an account to a person; others cannot link", async ({
    browser,
    baseURL,
}) => {
    const email = fakeEmail(`t015-user-${tag}`);
    const account = await createTestUser(email);
    const [{ id: person }] = queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${PERSON}', 'believer') returning id`,
    );
    const admin = await browser.newContext();
    const userContext = await browser.newContext();
    const other = await browser.newContext();
    try {
        // Matched no member: the record made from the account.
        const userPage = await userContext.newPage();
        await signInAs(userContext, { email, id: account }, baseURL!);
        await userPage.goto("/admin/account");
        const myName = userPage
            .getByRole("region", { name: "My details" })
            .getByLabel("Full name");
        await expect(myName).toHaveValue("Test Person");

        // System admin links the account on the profile.
        const page = await admin.newPage();
        await signInAs(admin, fakeUsers.sysadmin, baseURL!);
        await page.goto(`/admin/people/${person}`);
        const section = page.getByRole("region", { name: "Admin account" });
        await section.getByLabel("Link an admin account").fill("test person");
        await section.getByRole("option", { name: "Test Person" }).click();
        await section.getByRole("button", { name: "Link" }).click();
        // The account takes the member's name; the record made from it is gone.
        await expect(section.locator("[data-linked-account]")).toHaveText(
            `Linked to the account ${PERSON}.`,
        );
        expect(
            queryLocal(
                `select full_name, email from public.people where email = '${email}'`,
            ),
        ).toEqual([{ full_name: PERSON, email }]);
        await expect(
            page.getByRole("region", { name: "Information", exact: true }),
        ).toContainText("Has an admin account");

        // The Users page names the person record.
        await page.goto("/admin/users");
        await expect(
            page.locator("[data-user-person]:visible", { hasText: PERSON }),
        ).toHaveText(`Person record: ${PERSON}`);

        // The user now edits their own details.
        await userPage.goto("/admin/account");
        await expect(myName).toHaveValue(PERSON);
        await expect(userPage.getByRole("banner")).toContainText(PERSON);

        // Head Unit sees the profile but no link section.
        const otherPage = await other.newPage();
        await signInAs(other, fakeUsers.pastoral, baseURL!);
        await otherPage.goto(`/admin/people/${person}`);
        await expect(
            otherPage.getByRole("heading", { level: 1, name: PERSON }),
        ).toBeVisible();
        await expect(
            otherPage.getByRole("region", { name: "Admin account" }),
        ).toHaveCount(0);

        // Unlinking (with a confirmation).
        await page.goto(`/admin/people/${person}`);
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
        // The account has a record of its own again.
        expect(
            queryLocal(
                `select from_account from public.people where profile_id = '${account}' and id <> '${person}'`,
            ),
        ).toEqual([{ from_account: true }]);
    } finally {
        queryLocal(
            `delete from public.people where id = '${person}' returning id`,
        );
        await deleteTestUser(email);
        await admin.close();
        await userContext.close();
        await other.close();
    }
});
