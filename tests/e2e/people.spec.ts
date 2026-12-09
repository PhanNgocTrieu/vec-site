import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// 004 T008: the people list (spec US1). Seed: fake-data/seed/03-members.sql (13 active
// people) and 04-groups.sql (the Leader leads the Hải Châu group: 4 people).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const names = (page: Page) =>
    page.locator("[data-person]:visible [data-person-name]");

async function seriousViolations(page: Page) {
    const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
    return results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => ({ rule: v.id, targets: v.nodes.map((n) => n.target) }));
}

test("the Secretary searches without accents and filters", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/people");
    await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("13 people");

    // Typing updates the URL after a pause; no button needed.
    await page.getByLabel("Search").fill("nguyen van");
    await expect(page).toHaveURL(/\?q=nguyen\+van$/);
    await expect(names(page)).toHaveText(["Nguyễn Văn An", "Nguyễn Văn Bình"]);
    // The household and groups show with each person.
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
    await expect(page.getByRole("status")).toHaveText("15 people");
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/admin\/people$/);
});

test("a group lead looks up names across the church, without contact details (004 T026)", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/people");
    await expect(
        page.getByRole("heading", { name: "Find a person" }),
    ).toBeVisible();
    // Nobody named Nguyễn is in the fake Leader's group.
    await page.getByLabel("Search").fill("nguyen");
    await page.getByRole("button", { name: "Find" }).click();
    await expect(names(page)).toHaveText([
        "Nguyễn Minh Khang",
        "Nguyễn Văn An",
        "Nguyễn Văn Bình",
    ]);
    await expect(page.getByRole("main")).not.toContainText("0900");
    await expect(page.getByRole("main")).not.toContainText("@vision-fake.test");
    await expect(page.getByRole("main").getByRole("link")).toHaveCount(0);
});

test("the Treasurer looks up names without contact details", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/people");
    await expect(page.getByRole("heading", { name: "Tra tên" })).toBeVisible();
    await page.getByLabel("Tìm").fill("nguyen");
    await page.getByRole("button", { name: "Tra" }).click();
    await expect(names(page)).toHaveText([
        "Nguyễn Minh Khang",
        "Nguyễn Văn An",
        "Nguyễn Văn Bình",
    ]);
    await expect(page.getByRole("main")).toContainText("Gia đình anh An (giả)");
    await expect(page.getByRole("main")).not.toContainText("0900");
    await expect(page.getByRole("main")).not.toContainText("@vision-fake.test");
    expect(await seriousViolations(page)).toEqual([]);
});

test("Media cannot open the people page", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.media, baseURL!);
    await page.goto("/admin/people");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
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
