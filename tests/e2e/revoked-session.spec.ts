import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    profileLocale,
    userMetadata,
} from "./helpers/test-users";

// 004 T036: a session revoked elsewhere (signed out on every device, local database reset)
// while this browser's token is still valid. Pages still open (they only check the
// token), but saving the language must end the session here and show the login page,
// not an error page, and save nothing.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

/** Ends every session of the user in Supabase Auth; the browser keeps its token. */
function revokeSessions(userId: string) {
    queryLocal(
        `delete from auth.sessions where user_id = '${userId}' returning id`,
    );
}

async function expectSignedOut(page: Page) {
    await expect(page).toHaveURL(/\/admin\/login\?error=session_ended$/);
    await expect(
        page.getByText("Your session has ended", { exact: false }),
    ).toBeVisible();
    // Signed out in this browser too: the admin sends back to the login page.
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
}

test("switching the language in the menu after the session was revoked goes to the login page", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`revoked-header-${testInfo.project.name}`);
    const id = await createTestUser(email);
    try {
        await signInAs(context, { email, id }, baseURL!);
        await page.goto("/admin");
        await expect(
            page.getByRole("heading", { name: "Dashboard" }),
        ).toBeVisible();

        revokeSessions(id);
        // The page still opens with the token it has.
        await page.reload();
        await expect(
            page.getByRole("heading", { name: "Dashboard" }),
        ).toBeVisible();
        // The switch is at the bottom of the sidebar, in the drawer on phones.
        const openMenu = page.getByRole("button", { name: "Open menu" });
        if (await openMenu.isVisible()) await openMenu.click();
        await page.getByRole("button", { name: "Tiếng Việt" }).click();
        await expectSignedOut(page);
        // Nothing was saved.
        expect(await profileLocale(id)).toBe("en");
        expect((await userMetadata(id)).locale).toBe("en");
    } finally {
        await deleteTestUser(email);
    }
});

test("saving the language on Personal information after the session was revoked goes to the login page", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`revoked-account-${testInfo.project.name}`);
    const id = await createTestUser(email);
    try {
        await signInAs(context, { email, id }, baseURL!);
        await page.goto("/admin/account");
        await page.getByLabel("Tiếng Việt").check();
        await page.getByLabel("Full name").fill("Fake Renamed Person");

        revokeSessions(id);
        await page.getByRole("button", { name: "Save" }).click();
        await expectSignedOut(page);
        expect(await profileLocale(id)).toBe("en");
        expect(
            queryLocal<{ full_name: string }>(
                `select full_name from public.profiles where id = '${id}'`,
            )[0].full_name,
        ).toBe("Test Person");
    } finally {
        await deleteTestUser(email);
    }
});
