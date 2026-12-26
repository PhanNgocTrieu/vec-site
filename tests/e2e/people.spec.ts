import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// The people list (spec-structure.md 3.2): everyone with members.view reads it, Staff
// included. Seed: fake-data/seed/03-members.sql and 04-groups.sql, plus one person
// per admin account without a member (01-users.sql).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const names = (page: Page) =>
    page.locator("[data-person]:visible [data-person-name]");

/**
 * The page counts the people in the database. Other tests add and remove accounts, and with
 * them members, at the same time: count again until both agree.
 */
async function expectCount(page: Page, unit: string, where = "true") {
    await expect(async () => {
        const [{ n }] = queryLocal<{ n: number }>(
            `select count(*)::int as n from public.people where ${where}`,
        );
        await page.reload();
        await expect(page.getByRole("status")).toHaveText(`${n} ${unit}`, {
            timeout: 2_000,
        });
    }).toPass({ timeout: 45_000 });
}

async function seriousViolations(page: Page) {
    const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
    return results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => ({ rule: v.id, targets: v.nodes.map((n) => n.target) }));
}

test("Staff search without accents and filter", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/people");
    await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
    await expectCount(page, "people", "activity = 'active'");

    // Typing updates the URL after a pause; no button needed.
    await page.getByLabel("Search").fill("nguyen van");
    await expect(page).toHaveURL(/\?q=nguyen\+van$/);
    await expect(names(page)).toHaveText(["Nguyễn Văn An", "Nguyễn Văn Bình"]);
    // The groups show with each person.
    await expect(
        page
            .locator("[data-person]:visible")
            .filter({ hasText: "Nguyễn Văn An" }),
    ).toContainText("Son Tra group (fake) (Lead)");

    // More filters: non-believers only.
    await page.getByLabel("Search").fill("");
    await page.getByText("More filters").click();
    await page.getByLabel("Faith").selectOption("non_believer");
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page).toHaveURL(/faith=non_believer/);
    await expect(names(page)).toHaveText([
        "Emily Fake",
        "Hoàng Gia Huy",
        "Ngô Quốc Bảo",
        "Võ Văn Dũng",
    ]);

    // Moved away and deceased people only appear when asked for.
    await page.goto("/admin/people?activity=all");
    await expectCount(page, "people");
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/admin\/people$/);
});

test("the list follows the reader's language", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/people");
    await expect(page.getByRole("heading", { name: "Tín hữu" })).toBeVisible();
    await expectCount(page, "người", "activity = 'active'");
    expect(await seriousViolations(page)).toEqual([]);
});

test("the list has no serious accessibility problems and fits a 360px phone", async ({
    browser,
    baseURL,
    isMobile,
}) => {
    test.skip(isMobile, "uses its own 360px window");
    for (const width of [1280, 360]) {
        const context = await browser.newContext({
            viewport: { width, height: 800 },
        });
        await signInAs(context, fakeUsers.secretary, baseURL!);
        const page = await context.newPage();
        await page.goto("/admin/people?q=nguyen");
        await expect(names(page).first()).toBeVisible();
        await page.getByText("More filters").click();
        expect(await seriousViolations(page), `${width}px`).toEqual([]);
        const overflow = await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        );
        expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
        await context.close();
    }
});

test("the list shows whether a person is faithful and has confirmed consent", async ({
    page,
    context,
    baseURL,
}) => {
    // Seed: An is faithful, Long is not faithful at the moment; both confirmed consent.
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/people?q=an.nguyen%40vision-fake.test");
    const row = page.locator("[data-person]:visible");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Yes");
    await expect(row).toContainText("Confirmed");

    await page.goto("/admin/people?q=long.le%40vision-fake.test");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("No");
});
