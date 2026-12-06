import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

test.describe("public locale routing", () => {
    test("/ is English", async ({ page }) => {
        const response = await page.goto("/");
        expect(response?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", "en");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Vision English Church",
        );
        await expect(
            page
                .getByRole("main")
                .getByText("Vision Church is a family of Jesus"),
        ).toBeVisible();
    });

    test("/vi is Vietnamese", async ({ page }) => {
        const response = await page.goto("/vi");
        expect(response?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", "vi");
        await expect(
            page
                .getByRole("main")
                .getByText("Hội Thánh Vision là một gia đình"),
        ).toBeVisible();
    });

    test("/en redirects to / (English has no prefix)", async ({ page }) => {
        await page.goto("/en");
        await expect(page).toHaveURL(/\/$/);
    });

    test("unsupported locale /fr returns 404", async ({ page }) => {
        const response = await page.goto("/fr");
        expect(response?.status()).toBe(404);
        await expect(
            page.getByRole("heading", { name: "Page not found" }),
        ).toBeVisible();
    });

    test("unknown Vietnamese path returns a Vietnamese 404", async ({
        page,
    }) => {
        const response = await page.goto("/vi/khong-co");
        expect(response?.status()).toBe(404);
        await expect(
            page.getByRole("heading", { name: "Không tìm thấy trang" }),
        ).toBeVisible();
    });

    test("public pages do not set Supabase cookies", async ({
        page,
        context,
    }) => {
        await page.goto("/");
        const cookies = await context.cookies();
        expect(cookies.filter((c) => c.name.startsWith("sb-"))).toEqual([]);
    });
});

test.describe("admin access", () => {
    test("signed-out /admin redirects to /admin/login", async ({ page }) => {
        await page.goto("/admin");
        await expect(page).toHaveURL(/\/admin\/login$/);
        await expect(
            page.getByRole("heading", { name: "Sign in" }),
        ).toBeVisible();
    });

    test("signed-out deep admin path redirects to /admin/login", async ({
        page,
    }) => {
        await page.goto("/admin/users");
        await expect(page).toHaveURL(/\/admin\/login$/);
    });

    test("login page uses the NEXT_LOCALE cookie", async ({
        page,
        context,
        baseURL,
    }) => {
        await context.addCookies([
            { name: "NEXT_LOCALE", value: "vi", url: baseURL! },
        ]);
        await page.goto("/admin/login");
        await expect(page.locator("html")).toHaveAttribute("lang", "vi");
        await expect(
            page.getByRole("heading", { name: "Đăng nhập" }),
        ).toBeVisible();
    });

    test("signed-in user reaches /admin", async ({
        page,
        context,
        baseURL,
    }) => {
        test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.goto("/admin");
        await expect(page).toHaveURL(/\/admin$/);
        await expect(
            page.getByRole("heading", { name: "Dashboard" }),
        ).toBeVisible();
    });
});
