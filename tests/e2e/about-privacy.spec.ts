import { expect, test } from "@playwright/test";

// 002 T005: about page (US2) and privacy policy (US6), in both languages.

const pages = [
    {
        path: "/about",
        en: {
            title: "About us | Vision English Church",
            headings: [
                "Our story",
                "Our vision",
                "Our mission",
                "Our core values",
                "How we grow",
                "What we believe",
            ],
            text: "Vision Church is a family of Jesus",
        },
        vi: {
            title: "Giới thiệu | Vision English Church",
            headings: [
                "Câu chuyện của chúng tôi",
                "Khải tượng",
                "Sứ mạng",
                "Giá trị cốt lõi",
                "Cách chúng tôi lớn lên",
                "Niềm tin cơ bản",
            ],
            text: "Hội Thánh Vision là một gia đình",
        },
    },
    {
        path: "/privacy",
        en: {
            title: "Privacy policy | Vision English Church",
            headings: [
                "What we collect",
                "Why we use it",
                "Where it goes",
                "How long we keep it",
                "Protection against spam",
                "Cookies",
                "Your choices",
                "Contact",
            ],
            text: "deletes it after 24 hours",
        },
        vi: {
            title: "Chính sách quyền riêng tư | Vision English Church",
            headings: [
                "Chúng tôi thu những gì",
                "Để làm gì",
                "Thông tin được gửi đi đâu",
                "Giữ trong bao lâu",
                "Chống tin rác",
                "Cookie",
                "Quyền của bạn",
                "Liên hệ",
            ],
            text: "xóa mã này sau 24 giờ",
        },
    },
] as const;

for (const { path, en, vi } of pages) {
    test(`${path}: title, lang, hreflang and content in both languages`, async ({
        page,
    }) => {
        for (const [url, lang, expected] of [
            [path, "en", en],
            [`/vi${path}`, "vi", vi],
        ] as const) {
            await page.goto(url);
            await expect(page).toHaveTitle(expected.title);
            await expect(page.locator("html")).toHaveAttribute("lang", lang);
            await expect(
                page.locator('head link[rel="alternate"][hreflang="vi"]'),
            ).toHaveAttribute("href", new RegExp(`/vi${path}$`));
            await expect(
                page.locator('head link[rel="alternate"][hreflang="en"]'),
            ).toHaveAttribute("href", new RegExp(`[^i]${path}$`));
            const main = page.getByRole("main");
            await expect(main.getByRole("heading", { level: 2 })).toHaveText([
                ...expected.headings,
            ]);
            await expect(main).toContainText(expected.text);
        }
    });
}

test("about page has the ten core values and no photos", async ({ page }) => {
    await page.goto("/about");
    const main = page.getByRole("main");
    await expect(
        main
            .getByRole("region", { name: "Our core values" })
            .getByRole("listitem"),
    ).toHaveCount(10);
    await expect(main.getByRole("img")).toHaveCount(0);
});

test("footer links to the privacy policy; language switch keeps the page", async ({
    page,
}) => {
    await page.goto("/about");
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
