import { expect, test, type Page } from "@playwright/test";

// 002 T004: home page (US1) and visit page (US3).

const serviceIds = (page: Page) =>
    page
        .getByRole("main")
        .locator("[data-service]")
        .evaluateAll((els) => els.map((e) => e.getAttribute("data-service")));

test("home: vision, service times and the three next steps, in both languages", async ({
    page,
}) => {
    for (const [path, prefix, buttons, soon] of [
        [
            "/",
            "",
            ["Plan your visit", "Contact us", "Give"],
            "Service times are coming soon.",
        ],
        [
            "/vi",
            "/vi",
            ["Đến thăm", "Liên hệ", "Dâng hiến"],
            "Giờ nhóm sẽ sớm được cập nhật.",
        ],
    ] as const) {
        await page.goto(path);
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 1 })).toHaveText(
            "Vision English Church",
        );
        const [visit, contact, give] = buttons;
        await expect(main.getByRole("link", { name: visit })).toHaveAttribute(
            "href",
            `${prefix}/visit`,
        );
        await expect(
            main.getByRole("link", { name: contact, exact: true }),
        ).toHaveAttribute("href", `${prefix}/contact`);
        await expect(
            main.getByRole("link", { name: give, exact: true }),
        ).toHaveAttribute("href", `${prefix}/give`);
        // Until church.ts has real times, both pages show the same notice.
        if ((await serviceIds(page)).length === 0) {
            await expect(main).toContainText(soon);
        }
    }
});

test("home and visit pages list the same services (one source)", async ({
    page,
}) => {
    await page.goto("/");
    const onHome = await serviceIds(page);
    await page.goto("/visit");
    expect(await serviceIds(page)).toEqual(onHome);
});

test("visit page: title, sections, language switch keeps the page", async ({
    page,
}) => {
    await page.goto("/visit");
    await expect(page).toHaveTitle("Visit us | Vision English Church");
    const main = page.getByRole("main");
    for (const name of ["Service times", "Location", "Your first visit"]) {
        await expect(main.getByRole("heading", { name })).toBeVisible();
    }
    await expect(
        page.locator('head link[rel="alternate"][hreflang="vi"]'),
    ).toHaveAttribute("href", /\/vi\/visit$/);
    await page.getByRole("link", { name: "Tiếng Việt" }).click();
    await expect(page).toHaveURL(/\/vi\/visit$/);
    await expect(page).toHaveTitle(
        "Giờ nhóm & địa điểm | Vision English Church",
    );
    await expect(
        page
            .getByRole("main")
            .getByRole("heading", { name: "Lần đầu đến thăm" }),
    ).toBeVisible();
    // The menu marks the page.
    await expect(
        page.locator('a[aria-current="page"]').first(),
    ).toHaveAttribute("href", "/vi/visit");
});

test("no horizontal scrolling at 360px", async ({ browser }) => {
    const context = await browser.newContext({
        viewport: { width: 360, height: 740 },
    });
    const page = await context.newPage();
    for (const path of ["/", "/vi", "/visit", "/vi/visit"]) {
        await page.goto(path);
        const overflow = await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        );
        expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await context.close();
});
