import { expect, test } from "@playwright/test";

// 002 T005: the privacy policy (US6), in both languages. The site has no forms, so the page
// says nothing is collected.

const expected = {
    en: {
        title: "Privacy policy | Vision English Church",
        headings: ["What we collect", "Cookies", "Your choices", "Contact"],
        text: "This website has no forms",
    },
    vi: {
        title: "Chính sách quyền riêng tư | Vision English Church",
        headings: [
            "Chúng tôi thu những gì",
            "Cookie",
            "Quyền của bạn",
            "Liên hệ",
        ],
        text: "Trang web không có biểu mẫu nào",
    },
} as const;

test("/privacy: title, lang, hreflang and content in both languages", async ({
    page,
}) => {
    for (const [url, lang] of [
        ["/privacy", "en"],
        ["/vi/privacy", "vi"],
    ] as const) {
        await page.goto(url);
        await expect(page).toHaveTitle(expected[lang].title);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await expect(
            page.locator('head link[rel="alternate"][hreflang="vi"]'),
        ).toHaveAttribute("href", /\/vi\/privacy$/);
        await expect(
            page.locator('head link[rel="alternate"][hreflang="en"]'),
        ).toHaveAttribute("href", /[^i]\/privacy$/);
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 2 })).toHaveText([
            ...expected[lang].headings,
        ]);
        await expect(main).toContainText(expected[lang].text);
        await expect(main.getByRole("link", { name: /@/ })).toHaveAttribute(
            "href",
            /^mailto:/,
        );
    }
});

test("footer links to the privacy policy; language switch keeps the page", async ({
    page,
}) => {
    await page.goto("/");
    await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Privacy policy" })
        .click();
    await expect(page).toHaveURL(/\/privacy$/);
    await page.getByRole("link", { name: "Tiếng Việt" }).click();
    await expect(page).toHaveURL(/\/vi\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Chính sách quyền riêng tư",
    );
});
