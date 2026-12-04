import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// Admin language: profile → NEXT_LOCALE cookie → English (plan section 5).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("a user whose profile says vi sees Vietnamese", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin");
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();
});

test("the profile wins over the cookie", async ({ page, context, baseURL }) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await context.addCookies([
        { name: "NEXT_LOCALE", value: "en", url: baseURL! },
    ]);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();
});

test("a user whose profile says en sees English despite a vi cookie", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await context.addCookies([
        { name: "NEXT_LOCALE", value: "vi", url: baseURL! },
    ]);
    await page.goto("/admin");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
});

test("signed in without a profile: signed out, and the login page follows the cookie", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const { fakeEmail } = await import("@fake-data/fixtures/emails");
    await signInAs(
        context,
        fakeEmail(`no-profile-${testInfo.project.name}`),
        baseURL!,
    );
    await context.addCookies([
        { name: "NEXT_LOCALE", value: "vi", url: baseURL! },
    ]);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login\?error=not_invited$/);
    await expect(
        page.getByRole("heading", { name: "Đăng nhập" }),
    ).toBeVisible();
});
