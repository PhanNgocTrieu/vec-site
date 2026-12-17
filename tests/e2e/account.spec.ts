import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { enterCode, requestCodeEmail, signInWithCode } from "./helpers/login";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    profileLocale,
    userMetadata,
} from "./helpers/test-users";

// 001 T020: my account page (spec US5; plan sections 4.3 and 5).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("switching to Vietnamese changes the whole admin and survives signing in again", async ({
    page,
    context,
}, testInfo) => {
    const email = fakeEmail(`account-locale-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInWithCode(page, email);
    const firstCodeAt = Date.now();
    await expect(
        page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    await page.goto("/admin/account");
    await page.getByLabel("Tiếng Việt").check();
    await page.getByRole("button", { name: "Save" }).click();

    // Page, menu and header all switch.
    await expect(
        page.getByRole("heading", { name: "Thông tin cá nhân" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
    await expect(page.getByLabel("Họ tên")).toBeVisible();
    expect(await profileLocale(id)).toBe("vi");
    expect((await userMetadata(id)).locale).toBe("vi");

    // Sign out, forget this browser's cookies, sign in again: the profile decides.
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await context.clearCookies();
    // Supabase sends at most one email a second to an address (otp max_frequency in
    // supabase/config.jsonc); a production build gets here faster than that.
    await new Promise((r) => setTimeout(r, firstCodeAt + 1_100 - Date.now()));
    const { code, message } = await requestCodeEmail(page, email);
    // The sign-in email now comes in Vietnamese too.
    expect(message.Subject).toBe("Mã đăng nhập Vision English Church");
    await enterCode(page, code);
    await expect(
        page.getByRole("heading", { name: "Tổng quan" }),
    ).toBeVisible();
    await deleteTestUser(email);
});

test("changing my name shows it in the header; an empty name is refused", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`account-name-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    await page.goto("/admin/account");

    const name = page.getByLabel("Full name");
    await expect(name).toHaveValue("Test Person");
    await name.fill("   ");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await expect(name).toHaveAttribute("aria-invalid", "true");

    await name.fill("  Renamed Person  ");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.");
    await expect(page.getByRole("banner")).toContainText("Renamed Person");
    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Renamed Person");
    await deleteTestUser(email);
});

test("shows my email, position and responsibilities in my language", async ({
    page,
    context,
    baseURL,
}) => {
    // Personnel with no responsibility (fake-data/seed).
    await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
    await page.goto("/admin/account");
    const details = page.locator("dl");
    await expect(details).toContainText(fakeUsers.staffNoResponsibility.email);
    await expect(details).toContainText("Personnel");
    await expect(details).toContainText("None");

    // A Vietnamese-speaking account sees the Vietnamese names.
    await context.clearCookies();
    await signInAs(context, fakeUsers.counter, baseURL!);
    await page.goto("/admin/account");
    await expect(page.locator("dl")).toContainText("Nhân sự");

    // The System admin sees their responsibility.
    await context.clearCookies();
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/account");
    await expect(page.locator("dl")).toContainText("System admin");
});
