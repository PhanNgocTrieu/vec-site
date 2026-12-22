import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PUBLIC_PAGES } from "../../src/lib/public-pages";

// 002 T011 (US8): automated accessibility checks on every public page in both languages
// (desktop and phone projects), and no horizontal scrolling on a 360px-wide phone.

const localized = (href: string, locale: "en" | "vi") =>
    locale === "en" ? href : href === "/" ? "/vi" : `/vi${href}`;

const PATHS = [
    ...PUBLIC_PAGES.flatMap((href) => [
        localized(href, "en"),
        localized(href, "vi"),
    ]),
    // The 404 page.
    "/no-such-page",
    "/vi/no-such-page",
];

/** WCAG 2.1 A and AA violations rated serious or critical, in a readable form. */
async function seriousViolations(page: Page) {
    const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
    return results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => ({
            rule: v.id,
            impact: v.impact,
            help: v.help,
            targets: v.nodes.map((n) => n.target.join(" ")),
        }));
}

for (const path of PATHS) {
    test(`no serious accessibility problems on ${path}`, async ({ page }) => {
        await page.goto(path);
        expect(await seriousViolations(page)).toEqual([]);
    });
}

test("no horizontal scrolling at 360px on any public page", async ({
    browser,
    isMobile,
}) => {
    test.skip(isMobile, "uses its own 360px window");
    const context = await browser.newContext({
        viewport: { width: 360, height: 740 },
    });
    const page = await context.newPage();
    for (const path of PATHS) {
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
