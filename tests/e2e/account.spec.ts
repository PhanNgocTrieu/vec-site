import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { fakeUsers } from "@fake-data/fixtures/users";
import { enterCode, requestCodeEmail, signInWithCode } from "./helpers/login";
import { clearMailbox, extractOtp, waitForEmail } from "./helpers/mailpit";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import {
    createTestUser,
    deleteTestUser,
    findUserId,
    profileLocale,
    userMetadata,
} from "./helpers/test-users";

// My account page: my details (with my name), language, email (spec 3.7).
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
    await page.getByRole("button", { name: "Save", exact: true }).click();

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

test("changing my name in my details shows it in the header and the menu; an empty name is refused", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`account-name-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    await page.goto("/admin/account");

    // One name only: the one on my member record, created with the account.
    const details = page.getByRole("region", { name: "My details" });
    const save = details.getByRole("button", { name: "Save my details" });
    const name = page.getByLabel("Full name");
    await expect(name).toHaveValue("Test Person");
    await name.fill("   ");
    await save.click();
    await expect(name).toHaveAttribute("aria-invalid", "true");

    await name.fill("  Renamed Person  ");
    await save.click();
    await expect(details.getByRole("status")).toHaveText("Saved.");
    await expect(page.getByRole("banner")).toContainText("Renamed Person");
    // The bottom of the menu shows the same name (the sidebar is hidden on phones).
    await expect(page.locator('aside a[href="/admin/account"]')).toContainText(
        "Renamed Person",
    );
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

test("I change my email with the code sent to the new address", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`account-email-${testInfo.project.name}`);
    const newEmail = fakeEmail(`account-email-new-${testInfo.project.name}`);
    await deleteTestUser(newEmail);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    await page.goto("/admin/account");
    const change = page.getByRole("region", { name: "Change my email" });

    // An address another account uses is refused.
    await change.getByLabel("New email").fill(fakeUsers.deacon.email);
    await change.getByRole("button", { name: "Send the code" }).click();
    await expect(change.getByRole("alert")).toHaveText(
        "Another account already uses this email.",
    );

    await clearMailbox(newEmail);
    const since = new Date();
    await change.getByLabel("New email").fill(newEmail);
    await change.getByRole("button", { name: "Send the code" }).click();
    await expect(change.getByRole("status")).toHaveText(
        `We sent a code to ${newEmail}.`,
    );
    const message = await waitForEmail(newEmail, { since });
    expect(message.Subject).toBe(
        "Confirm your Vision English Church email change",
    );

    // Still waiting after a reload; a wrong code changes nothing.
    await page.reload();
    await change.getByLabel("Code").fill("000000");
    await change.getByRole("button", { name: "Confirm the new email" }).click();
    await expect(change.getByRole("alert")).toHaveText(
        /This code is wrong or has expired/,
    );

    await change.getByLabel("Code").fill(extractOtp(message.Text));
    await change.getByRole("button", { name: "Confirm the new email" }).click();
    await expect(change.getByRole("status")).toHaveText(
        "Your email has changed. From now on, sign in with the new address.",
    );
    await expect(page.locator("dl")).toContainText(newEmail);
    expect(await findUserId(newEmail)).toBe(id);
    const [profile] = queryLocal<{ email: string }>(
        `select email from public.profiles where id = '${id}'`,
    );
    expect(profile.email).toBe(newEmail);
    await deleteTestUser(newEmail);
});

// A 2×1 PNG: the browser crops and shrinks it to a small square JPEG before upload.
const TINY_PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGN4sFjtv7SW338AE+IEOwyQN2sAAAAASUVORK5CYII=",
    "base64",
);

test("I add, see and remove my photo", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const email = fakeEmail(`account-photo-${testInfo.project.name}`);
    const id = await createTestUser(email);
    await signInAs(context, { email, id }, baseURL!);
    await page.goto("/admin/account");

    const photo = page.getByRole("region", { name: "My photo" });
    await expect(photo.locator("img")).toHaveCount(0);
    await photo.getByLabel("Choose a photo").setInputFiles({
        name: "me.png",
        mimeType: "image/png",
        buffer: TINY_PNG,
    });
    await expect(photo.getByRole("status")).toHaveText("Photo saved.");

    const [path] = queryLocal<{ avatar_path: string }>(
        `select avatar_path from public.profiles where id = '${id}'`,
    );
    expect(path.avatar_path).toMatch(new RegExp(`^${id}/[0-9a-f-]{36}\\.jpg$`));
    // The header shows it too, served as a JPEG to signed-in admin users only.
    await expect(
        page.locator('aside a[href="/admin/account"] img'),
    ).toHaveAttribute("src", `/admin/avatar/${path.avatar_path}`);
    const header = page.getByRole("banner").locator("img");
    await expect(header).toHaveAttribute(
        "src",
        `/admin/avatar/${path.avatar_path}`,
    );
    const image = await page.request.get(`/admin/avatar/${path.avatar_path}`);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/jpeg");
    const anonymous = await fetch(
        new URL(`/admin/avatar/${path.avatar_path}`, baseURL),
        { redirect: "manual" },
    );
    expect(anonymous.status).not.toBe(200);

    await photo.getByRole("button", { name: "Remove photo" }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Remove" })
        .click();
    await expect(photo.getByRole("status")).toHaveText("Photo removed.");
    await expect(page.getByRole("banner").locator("img")).toHaveCount(0);
    await expect(
        page.locator('aside a[href="/admin/account"] img'),
    ).toHaveCount(0);
    const [after] = queryLocal<{ avatar_path: string | null; files: number }>(
        `select p.avatar_path,
                (select count(*)::int from storage.objects o
                  where o.bucket_id = 'avatars' and o.name like '${id}/%') as files
           from public.profiles p where p.id = '${id}'`,
    );
    expect(after).toEqual({ avatar_path: null, files: 0 });
    await deleteTestUser(email);
});
