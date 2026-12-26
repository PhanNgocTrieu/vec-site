import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInWithCode } from "./helpers/login";
import { clearMailbox, countEmails, waitForEmail } from "./helpers/mailpit";
import { signInAs } from "./helpers/supabase-session";
import {
    deleteTestUser,
    findUserId,
    profileStatus,
} from "./helpers/test-users";

// Inviting a user (Settings → Users, System admin only).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

async function fillInvite(
    page: Page,
    v: {
        fullName: string;
        email: string;
        locale?: "English" | "Tiếng Việt";
        position?: string;
        responsibilities?: string[];
    },
) {
    await page.goto("/admin/users/invite");
    await page.getByLabel("Full name").fill(v.fullName);
    await page.getByLabel("Email").fill(v.email);
    if (v.locale) await page.getByRole("radio", { name: v.locale }).check();
    if (v.position) {
        await page.getByLabel("Position").selectOption({ label: v.position });
    }
    for (const r of v.responsibilities ?? []) {
        await page
            .getByRole("group", { name: "Responsibilities" })
            .getByRole("checkbox", { name: r })
            .check();
    }
    await page.getByRole("button", { name: "Send invitation" }).click();
}

test.describe("as System admin", () => {
    test.beforeEach(async ({ context, baseURL }) => {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
    });

    test("invite in Vietnamese → email → they sign in and become active", async ({
        page,
        browser,
    }, testInfo) => {
        const email = fakeEmail(`invite-vi-${testInfo.project.name}`);
        await deleteTestUser(email);
        await clearMailbox(email);
        const since = new Date();

        await fillInvite(page, {
            fullName: "Invited Person",
            email: email.toUpperCase(),
            locale: "Tiếng Việt",
            position: "Group lead / deputy",
        });
        await expect(page.getByRole("status")).toHaveText(
            new RegExp(`Invitation sent to ${email}`),
        );

        // Listed as invited, with what was assigned.
        await page.getByRole("link", { name: "See invited users" }).click();
        // Found by email: the desktop and mobile runs share the name and may overlap.
        const row = page.locator("[data-user]:visible").filter({
            hasText: email,
        });
        await expect(row).toContainText("Invited Person");
        await expect(row).toContainText("Invited");
        await expect(row).toContainText("Group lead / deputy");

        // The email is in Vietnamese and greets them by name.
        const message = await waitForEmail(email, { since });
        expect(message.Subject).toBe(
            "Lời mời vào trang quản lý Vision English Church",
        );
        expect(message.Text).toContain("Chào Invited Person");

        // The email sends them to the login page (no expiring link: plan section 9, S4.1).
        expect(message.HTML).toContain(
            'href="http://localhost:3000/admin/login"',
        );

        // They sign in with a code in their own browser; the admin opens in their language.
        const theirs = await browser.newContext();
        const theirPage = await theirs.newPage();
        await signInWithCode(theirPage, email);
        await expect(
            theirPage.getByRole("heading", { name: "Tổng quan" }),
        ).toBeVisible();
        const id = (await findUserId(email))!;
        expect(await profileStatus(id)).toBe("active");
        await theirs.close();

        // The audit log names the inviter.
        const rows = queryLocal<{ table_name: string; actor_id: string }>(
            `select table_name, actor_id from audit.log
             where action = 'insert' and record_id like '${id}%'
             order by table_name`,
        );
        expect(rows).toEqual([
            { table_name: "public.profiles", actor_id: fakeUsers.sysadmin.id },
        ]);
        // They are in the member list too.
        const people = queryLocal(
            `select full_name, email, from_account from public.people where profile_id = '${id}'`,
        );
        expect(people).toEqual([
            { full_name: "Invited Person", email, from_account: true },
        ]);
        await deleteTestUser(email);
    });

    test("inviting a member's email links the account to them, under their name", async ({
        page,
    }, testInfo) => {
        const email = fakeEmail(`invite-member-${testInfo.project.name}`);
        const member = `Fake Invited Member ${testInfo.project.name}`;
        await deleteTestUser(email);
        queryLocal(
            `delete from public.people where email = '${email}' returning id`,
        );
        queryLocal(
            `insert into public.people (full_name, email, faith) values ('${member}', '${email}', 'believer') returning id`,
        );
        await fillInvite(page, {
            fullName: "Typed Differently",
            email,
            position: "Personnel",
        });
        await expect(page.getByRole("status")).toContainText("Invitation sent");
        const id = (await findUserId(email))!;
        expect(
            queryLocal(
                `select a.full_name, p.full_name as member
                 from public.profiles a join public.people p on p.profile_id = a.id
                 where a.id = '${id}'`,
            ),
        ).toEqual([{ full_name: member, member }]);
        await deleteTestUser(email);
        queryLocal(
            `delete from public.people where email = '${email}' returning id`,
        );
    });

    test("an invited Personnel member without a responsibility gets in to the dashboard", async ({
        page,
        browser,
    }, testInfo) => {
        const email = fakeEmail(`invite-code-${testInfo.project.name}`);
        await deleteTestUser(email);
        await fillInvite(page, {
            fullName: "Code Person",
            email,
            position: "Personnel",
        });
        await expect(page.getByRole("status")).toContainText("Invitation sent");

        const theirs = await browser.newContext();
        const theirPage = await theirs.newPage();
        await signInWithCode(theirPage, email);
        // Personnel without a responsibility open the dashboard (006 plan 3.2: admin
        // access, the finance summary, expense requests).
        await expect(
            theirPage.getByRole("heading", { level: 1, name: "Dashboard" }),
        ).toBeVisible();
        expect(await profileStatus((await findUserId(email))!)).toBe("active");
        await theirs.close();
        await deleteTestUser(email);
    });

    test("an email that already has an account is refused, in any letter case", async ({
        page,
    }) => {
        const { email } = fakeUsers.leader;
        await clearMailbox(email);
        await fillInvite(page, {
            fullName: "Someone Else",
            email: email.replace("leader", "LEADER"),
            position: "Personnel",
        });
        await expect(page.getByRole("main").getByRole("alert")).toHaveText(
            "This email already has an account. Find the person in the user list instead.",
        );
        await page.waitForTimeout(1000);
        expect(await countEmails(email)).toBe(0);
        const rows = queryLocal<{ n: number }>(
            `select count(*)::int as n from public.profiles where email = '${email}'`,
        );
        expect(rows[0].n).toBe(1);
    });

    test("if saving fails after the email went out, the account is removed again", async ({
        page,
    }, testInfo) => {
        const email = fakeEmail(`invite-rollback-${testInfo.project.name}`);
        await deleteTestUser(email);
        // A responsibility that exists when the form loads but is gone when it is
        // submitted, so the assignment fails on its foreign key after the Auth user was
        // created.
        const code = `temp_${testInfo.project.name}`;
        const name = `Temporary Responsibility ${testInfo.project.name}`;
        const rest = `${process.env.SUPABASE_URL}/rest/v1/responsibilities`;
        const headers = {
            apikey: process.env.SUPABASE_SECRET_KEY!,
            Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`,
            "Content-Type": "application/json",
        };
        await fetch(`${rest}?code=eq.${code}`, { method: "DELETE", headers });
        await fetch(rest, {
            method: "POST",
            headers,
            body: JSON.stringify({
                code,
                name_en: name,
                name_vi: name,
                sort_order: 99,
            }),
        });

        await page.goto("/admin/users/invite");
        await page.getByLabel("Full name").fill("Rollback Person");
        await page.getByLabel("Email").fill(email);
        await page.getByLabel("Position").selectOption({ label: "Personnel" });
        await page.getByRole("checkbox", { name }).check();
        await fetch(`${rest}?code=eq.${code}`, { method: "DELETE", headers });
        await page.getByRole("button", { name: "Send invitation" }).click();

        await expect(page.getByRole("main").getByRole("alert")).toHaveText(
            "The invitation could not be completed. Nothing was saved. Please try again.",
        );
        expect(await findUserId(email)).toBeUndefined();
        const rows = queryLocal<{ n: number }>(
            `select count(*)::int as n from public.profiles where email = '${email}'`,
        );
        expect(rows[0].n).toBe(0);
        expect(
            queryLocal(`select id from public.people where email = '${email}'`),
        ).toEqual([]);
    });

    test("the position must be chosen by hand; required fields are checked", async ({
        page,
    }, testInfo) => {
        const email = fakeEmail(`invite-missing-${testInfo.project.name}`);
        await deleteTestUser(email);
        await fillInvite(page, {
            fullName: " ",
            email: "not-an-email",
        });
        await expect(page.getByText("Enter the full name.")).toBeVisible();
        await expect(
            page.getByText("Enter a valid email address."),
        ).toBeVisible();
        await expect(page.getByText("Choose a position.")).toBeVisible();
        await expect(page.getByLabel("Position")).toHaveValue("");
        expect(await findUserId(email)).toBeUndefined();
    });
});

test("people without users.manage cannot open the invite page", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/users/invite");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

// 004 T019 (spec 001 v0.4): only the System admin manages users, not the Head Unit.
test("the Head Unit cannot open the user list or invite", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
    await page.goto("/admin/users/invite");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});
