import { expect, test } from "@playwright/test";
import { PUBLIC_PAGES } from "../../src/lib/public-pages";

// 002 T010: sitemap, robots.txt, admin noindex and link previews.
// Addresses in the sitemap and og:image carry the build's site URL, which may differ from
// the server under test, so only their paths are compared or fetched.

const pathOf = (url: string) => new URL(url).pathname;
const localized = (href: string, locale: "en" | "vi") =>
    locale === "en" ? href : href === "/" ? "/vi" : `/vi${href}`;

test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "same files on every screen");
});

test("sitemap.xml lists every public page in both languages with hreflang", async ({
    request,
}) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
        loc: pathOf(/<loc>(.*?)<\/loc>/.exec(m[1])![1]),
        alternates: Object.fromEntries(
            [
                ...m[1].matchAll(
                    /<xhtml:link rel="alternate" hreflang="(\w+)" href="([^"]+)"/g,
                ),
            ].map((a) => [a[1], pathOf(a[2])]),
        ),
    }));

    expect(entries).toHaveLength(PUBLIC_PAGES.length * 2);
    for (const href of PUBLIC_PAGES) {
        const alternates = {
            en: localized(href, "en"),
            vi: localized(href, "vi"),
        };
        for (const locale of ["en", "vi"] as const) {
            expect(entries).toContainEqual({
                loc: localized(href, locale),
                alternates,
            });
        }
    }
});

test("robots.txt blocks search engines while the site is Coming soon", async ({
    request,
}) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toMatch(/User-Agent: \*\s+Disallow: \/\s/);
    expect(text).toMatch(/Sitemap: \S+\/sitemap\.xml/);
});

test("the admin area asks search engines not to index it", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex/,
    );
});

test("every public page has a link preview image in its language", async ({
    page,
    request,
}) => {
    const images = new Set<string>();
    for (const href of PUBLIC_PAGES) {
        for (const locale of ["en", "vi"] as const) {
            await page.goto(localized(href, locale));
            const content = await page
                .locator('meta[property="og:image"]')
                .first()
                .getAttribute("content");
            const path = pathOf(content!);
            expect(path).toMatch(new RegExp(`^/${locale}/opengraph-image`));
            images.add(path);
            await expect(
                page.locator('meta[property="og:site_name"]'),
            ).toHaveAttribute("content", "Vision English Church");
        }
    }
    expect(images.size).toBe(2);
    for (const path of images) {
        const res = await request.get(path);
        expect(res.status()).toBe(200);
        expect(res.headers()["content-type"]).toBe("image/png");
        expect((await res.body()).length).toBeGreaterThan(1000);
    }
});
