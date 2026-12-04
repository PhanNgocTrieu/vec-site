import { expect, test, type Page } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import {
    clearMailbox,
    countEmails,
    extractOtp,
    extractSignInLink,
    waitForEmail,
} from "./helpers/mailpit";
import {
    createTestUser,
    deleteTestUser,
    findUserId,
    profileStatus,
    userMetadata,
} from "./helpers/test-users";

// 001 US1: sign in by emailed code or link, sign out (spec US1, plan section 4.2).
// Each test uses its own throwaway account per project, so desktop and mobile run in parallel.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const SAME_MESSAGE = /has been invited, a 6-digit sign-in code is on its way/;

/** Asks for a code on the login page and returns it from Mailpit. */
async function requestCode(page: Page, email: string): Promise<string> {
    await clearMailbox(email);
    const since = new Date();
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await expect(page.getByRole("status")).toHaveText(SAME_MESSAGE);
    return extractOtp((await waitForEmail(email, { since })).Text);
}

async function enterCode(page: Page, code: string) {
    await page.getByLabel("Sign-in code").fill(code);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("an invited user signs in with the emailed code and becomes active", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`login-invited-${testInfo.project.name}`);
    const id = await createTestUser(email, {
        status: "invited",
        locale: "vi",
        metadataLocale: "en",
    });

    const code = await requestCode(page, email);
    await enterCode(page, code);

    await expect(page).toHaveURL(/\/admin$/);
    // The profile says Vietnamese.
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();
    expect(await profileStatus(id)).toBe("active");
    // The email language follows the profile again (plan section 9, S1.2).
    expect((await userMetadata(id)).locale).toBe("vi");
    await deleteTestUser(email);
});

test("an uninvited email gets the same message, no email and no account", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`login-stranger-${testInfo.project.name}`);
    await deleteTestUser(email);
    await clearMailbox(email);

    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await expect(page.getByRole("status")).toHaveText(SAME_MESSAGE);

    await page.waitForTimeout(1500);
    expect(await countEmails(email)).toBe(0);
    expect(await findUserId(email)).toBeUndefined();
});

test("a wrong code and an old code are refused; sign out ends the session", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`login-codes-${testInfo.project.name}`);
    await createTestUser(email);

    const code = await requestCode(page, email);
    await enterCode(page, code === "000000" ? "111111" : "000000");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        "This code is wrong or has expired. Check it, or send a new code.",
    );
    await page.getByLabel("Sign-in code").fill("12");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/login/);

    await enterCode(page, code);
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);

    // A used code (and the one a new code replaced) no longer works.
    await page.waitForTimeout(1100); // local limit: one email per second
    await requestCode(page, email);
    await enterCode(page, code);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        /wrong or has expired/,
    );
    await deleteTestUser(email);
});

test("the link in the email signs in too", async ({ page }, testInfo) => {
    const email = fakeEmail(`login-link-${testInfo.project.name}`);
    await createTestUser(email);
    await clearMailbox(email);
    const since = new Date();

    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await expect(page.getByRole("status")).toHaveText(SAME_MESSAGE);
    const message = await waitForEmail(email, { since });

    await page.goto(extractSignInLink(message.HTML));
    await expect(page).toHaveURL(/\/admin$/);
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    await deleteTestUser(email);
});

test("a disabled account cannot get in, even with a valid code", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`login-disabled-${testInfo.project.name}`);
    await createTestUser(email, { status: "disabled" });

    await enterCode(page, await requestCode(page, email));
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        "This account has been disabled. Contact the church administrator.",
    );
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await deleteTestUser(email);
});

test("a banned account's code is refused like a wrong code", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`login-banned-${testInfo.project.name}`);
    await createTestUser(email, { status: "disabled", banned: true });

    await enterCode(page, await requestCode(page, email));
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        /wrong or has expired/,
    );
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await deleteTestUser(email);
});

test("an account without a profile cannot get in", async ({
    page,
}, testInfo) => {
    const email = fakeEmail(`login-no-profile-${testInfo.project.name}`);
    await createTestUser(email, { withoutProfile: true });

    await enterCode(page, await requestCode(page, email));
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        /This account cannot sign in/,
    );
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await deleteTestUser(email);
});

test("callback errors send the user back with a clear message", async ({
    page,
}) => {
    // What Supabase returns for an uninvited Google account (plan section 9, S1.1).
    await page.goto(
        "/admin/auth/callback?error=access_denied&error_code=signup_disabled",
    );
    await expect(page).toHaveURL(/\/admin\/login\?error=not_invited$/);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        /Ask the church administrator for an invitation/,
    );

    await page.goto("/admin/auth/callback?code=not-a-real-code");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        /link is invalid or has expired/,
    );
});

test("the login page switches language", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await page.getByRole("button", { name: "Tiếng Việt" }).click();
    await expect(
        page.getByRole("heading", { name: "Đăng nhập" }),
    ).toBeVisible();
    await expect(page.getByLabel("Mã đăng nhập")).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: "Gửi mã đăng nhập" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
