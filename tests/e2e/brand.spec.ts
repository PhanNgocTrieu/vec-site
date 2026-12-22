import { expect, test } from "@playwright/test";

test("home page shows the logo in brand colours", async ({ page }) => {
    await page.goto("/");
    const logo = page.getByRole("img", { name: "Vision English Church" });
    await expect(logo).toBeVisible();
    await expect(logo.locator("circle").first()).toHaveAttribute(
        "fill",
        "var(--brand-gold)",
    );
    // The logo keeps its own colours; the title on the navy "Coming soon" block is white
    // (010 D12), and headings elsewhere use the interface navy (#23364d, 010 D1).
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
        "color",
        "rgb(255, 255, 255)",
    );
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
        "color",
        "rgb(35, 54, 77)",
    );
});

test("Vietnamese text renders in Inter with diacritics", async ({ page }) => {
    await page.goto("/vi");
    const text = "Hội Thánh Vision là một gia đình";
    await expect(page.getByRole("main").getByText(text)).toBeVisible();
    await expect(page.locator("body")).toHaveCSS("font-family", /Inter/);
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(
        (sample) =>
            [...document.fonts].some(
                (f) => f.family.includes("Inter") && f.status === "loaded",
            ) && document.fonts.check("16px Inter", sample),
        text,
    );
    expect(loaded).toBe(true);
});

for (const path of ["/", "/vi", "/admin/login"]) {
    test(`favicon is linked on ${path}`, async ({ page }) => {
        await page.goto(path);
        await expect(
            page.locator('link[rel="icon"][href*="icon.svg"]'),
        ).toHaveCount(1);
        await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(
            1,
        );
    });
}

test("icon files are served", async ({ request }) => {
    const svg = await request.get("/icon.svg");
    expect(svg.status()).toBe(200);
    expect(svg.headers()["content-type"]).toContain("image/svg+xml");

    const html = await (await request.get("/")).text();
    const appleHref =
        html.match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/)?.[1] ??
        html.match(/href="([^"]+)"[^>]*rel="apple-touch-icon"/)?.[1];
    expect(appleHref).toBeTruthy();
    const png = await request.get(appleHref!.replace(/&amp;/g, "&"));
    expect(png.status()).toBe(200);
    expect(png.headers()["content-type"]).toContain("image/png");
});
