import { expect, test } from "@playwright/test";
import { church } from "../../src/content/church";
import { isPlaceholder } from "../../src/content/placeholder";
import { telHref } from "../../src/lib/service-times";

// 002 T003: main menu (desktop bar, phone drawer), footer with church facts and the privacy
// link, 404 page with the menu. Pages added in later tasks may still be 404 here.

const MENU = {
    en: {
        label: "Main menu",
        items: ["Home", "About", "Visit", "Give", "Contact"],
    },
    vi: {
        label: "Menu chính",
        items: ["Trang chủ", "Giới thiệu", "Giờ nhóm", "Dâng hiến", "Liên hệ"],
    },
};

test("desktop: the menu bar links every page in the page's language", async ({
    page,
    isMobile,
}) => {
    test.skip(isMobile, "the bar is for wide screens");
    for (const [path, locale, prefix] of [
        ["/", "en", ""],
        ["/vi", "vi", "/vi"],
    ] as const) {
        await page.goto(path);
        const nav = page
            .getByRole("banner")
            .getByRole("navigation", { name: MENU[locale].label });
        await expect(nav.getByRole("link")).toHaveText(MENU[locale].items);
        await expect(nav.getByRole("link").nth(1)).toHaveAttribute(
            "href",
            `${prefix}/about`,
        );
        // The home page is the current one.
        await expect(nav.getByRole("link").first()).toHaveAttribute(
            "aria-current",
            "page",
        );
        await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    }
    await expect(page.getByRole("button", { name: "Mở menu" })).toBeHidden();
});

test("desktop: keyboard users reach the menu after the logo", async ({
    page,
    isMobile,
}) => {
    test.skip(isMobile, "keyboard navigation");
    await page.goto("/");
    await page.keyboard.press("Tab"); // skip link
    await page.keyboard.press("Tab"); // logo
    await page.keyboard.press("Tab");
    await expect(
        page.getByRole("navigation", { name: "Main menu" }).getByRole("link", {
            name: "Home",
        }),
    ).toBeFocused();
});

test("phone: the menu opens as a drawer, works with the keyboard and closes", async ({
    page,
    isMobile,
}) => {
    test.skip(!isMobile, "the drawer is for phones");
    await page.goto("/vi");
    const banner = page.getByRole("banner");
    await expect(
        banner.getByRole("navigation", { name: "Menu chính" }),
    ).toBeHidden();

    const open = page.getByRole("button", { name: "Mở menu" });
    await open.click();
    const drawer = page.getByRole("dialog", { name: "Menu chính" });
    await expect(drawer.getByRole("link")).toHaveText(MENU.vi.items);
    await expect(
        drawer.getByRole("link", { name: "Trang chủ" }),
    ).toHaveAttribute("aria-current", "page");

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();

    await open.click();
    await drawer.getByRole("button", { name: "Đóng menu" }).click();
    await expect(drawer).toBeHidden();

    // Choosing a page closes the drawer.
    await open.click();
    await drawer.getByRole("link", { name: "Giới thiệu" }).click();
    await expect(page).toHaveURL(/\/vi\/about$/);
    await expect(drawer).toBeHidden();
});

test("footer: service times, contact and the privacy link, in both languages", async ({
    page,
}) => {
    for (const [path, services, privacy, href] of [
        ["/", "Service times", "Privacy policy", "/privacy"],
        ["/vi/missing", "Giờ nhóm", "Chính sách quyền riêng tư", "/vi/privacy"],
    ]) {
        await page.goto(path);
        const footer = page.getByRole("contentinfo");
        await expect(
            footer.getByRole("heading", { name: services }),
        ).toBeVisible();
        await expect(
            footer.getByRole("link", { name: privacy }),
        ).toHaveAttribute("href", href);
    }
    // Missing facts show the placeholder in the page's language.
    await expect(page.getByRole("contentinfo")).not.toContainText(
        "[Content needed]",
    );
});

test("footer: the phone number is a tel: link, with the contact person", async ({
    page,
}) => {
    test.skip(isPlaceholder(church.phone), "no phone number yet");
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(
        footer.getByRole("link", { name: church.phone }),
    ).toHaveAttribute("href", telHref(church.phone));
    if (church.contactName) {
        await expect(footer).toContainText(
            `${church.contactName}: ${church.phone}`,
        );
    }
});

test("the 404 page keeps the menu", async ({ page, isMobile }) => {
    await page.goto("/vi/missing");
    if (isMobile) {
        await expect(
            page.getByRole("button", { name: "Mở menu" }),
        ).toBeVisible();
    } else {
        await expect(
            page.getByRole("navigation", { name: "Menu chính" }),
        ).toBeVisible();
    }
});
