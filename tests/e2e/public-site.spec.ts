import { expect, test, type Page } from "@playwright/test";

// 001 T026: public site shell (spec: bilingual public site; plan sections 5, 6).
// Header with logo and language switch, footer, <html lang>, hreflang, titles, 404.

const alternate = (page: Page, hreflang: string) =>
    page.locator(`head link[rel="alternate"][hreflang="${hreflang}"]`);
const pathOf = async (page: Page, selector: string) =>
    new URL((await page.locator(selector).getAttribute("href"))!).pathname;

test("English home: header, footer, title, description, Coming soon", async ({
    page,
}) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Vision English Church");
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
        "content",
        /^Vision Church is a family of Jesus/,
    );
    const header = page.getByRole("banner");
    const homeLink = header.getByRole("link", {
        name: "Vision English Church",
    });
    await expect(homeLink).toHaveAttribute("href", "/");
    // Shows the short name; the full name is for screen readers only.
    await expect(homeLink.getByText("VEC", { exact: true })).toBeVisible();
    await expect(
        homeLink.getByText("Vision English Church", { exact: true }),
    ).toHaveClass(/\bsr-only\b/);
    await expect(
        header.getByRole("navigation", { name: "Languages" }).getByRole("link"),
    ).toHaveText(["Tiếng Việt"]);
    await expect(page.getByRole("contentinfo")).toContainText(
        "Vision English Church",
    );
    const main = page.getByRole("main");
    await expect(main).toContainText("Vision Church is a family of Jesus");
    await expect(main).toContainText("Coming soon");
    // Only the Coming soon page and the privacy policy: no menu to other pages.
    await expect(header.getByRole("navigation", { name: "Main" })).toHaveCount(
        0,
    );
    for (const gone of ["/about", "/visit", "/give", "/contact"]) {
        expect((await page.request.get(gone)).status()).toBe(404);
    }
});

test("hreflang and canonical point to both languages", async ({ page }) => {
    for (const [path, canonical] of [
        ["/", "/"],
        ["/vi", "/vi"],
    ]) {
        await page.goto(path);
        expect(
            await pathOf(page, 'head link[rel="alternate"][hreflang="en"]'),
        ).toBe("/");
        expect(
            await pathOf(page, 'head link[rel="alternate"][hreflang="vi"]'),
        ).toBe("/vi");
        expect(
            await pathOf(
                page,
                'head link[rel="alternate"][hreflang="x-default"]',
            ),
        ).toBe("/");
        expect(await pathOf(page, 'head link[rel="canonical"]')).toBe(
            canonical,
        );
        await expect(alternate(page, "en")).toHaveAttribute(
            "href",
            /^https?:\/\//,
        );
    }
});

test("switching language keeps the page, both ways", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Tiếng Việt" }).click();
    await expect(page).toHaveURL(/\/vi$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page.getByRole("main")).toContainText(
        "Hội Thánh Vision là một gia đình",
    );
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
        "content",
        /^Hội Thánh Vision là một gia đình/,
    );
    await expect(
        page.getByRole("navigation", { name: "Ngôn ngữ" }),
    ).toBeVisible();

    // English lives at "/", not "/en" (a production build would not redirect it).
    const english = page.getByRole("link", { name: "English", exact: true });
    await expect(english).toHaveAttribute("href", "/");
    await english.click();
    await expect(page).toHaveURL(/^http:\/\/[^/]+\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // Any page keeps its path: here a page that does not exist (yet).
    await page.goto("/no-such-page");
    await page.getByRole("link", { name: "Tiếng Việt" }).click();
    await expect(page).toHaveURL(/\/vi\/no-such-page$/);
    await expect(
        page.getByRole("heading", { name: "Không tìm thấy trang" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "English", exact: true }).click();
    await expect(page).toHaveURL(/^http:\/\/[^/]+\/no-such-page$/);
});

test("the 404 page has the site shell, a title in its language and a way home", async ({
    page,
}) => {
    for (const [path, title, home] of [
        ["/missing", "Page not found", "Go to the home page"],
        ["/vi/missing", "Không tìm thấy trang", "Về trang chủ"],
    ]) {
        const res = await page.goto(path);
        expect(res?.status()).toBe(404);
        await expect(page).toHaveTitle(title);
        await expect(page.getByRole("banner")).toBeVisible();
        await expect(page.getByRole("contentinfo")).toBeVisible();
        await page.getByRole("link", { name: home }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Vision English Church",
        );
    }
});

test("keyboard users can skip to the content", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard navigation");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await skip.press("Enter");
    await expect(page).toHaveURL(/#content$/);
});
