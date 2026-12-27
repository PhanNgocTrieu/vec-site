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
    // Colours are measured on the finished page, not while it fades in.
    await page.evaluate(() =>
        Promise.allSettled(
            document
                .getAnimations()
                .filter((a) => a.effect?.getTiming().iterations !== Infinity)
                .map((a) => a.finished),
        ),
    );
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
    await page.getByRole("searchbox", { name: "Search" }).fill("nguyen van");
    await expect(page).toHaveURL(/\?q=nguyen\+van$/);
    // Contains: a local database may hold more people with this name.
    await expect(names(page)).toContainText([
        "Nguyễn Văn An",
        "Nguyễn Văn Bình",
    ]);
    await expect(names(page).filter({ hasText: "John Smith" })).toHaveCount(0);
    // The groups show with each person.
    await expect(
        page
            .locator("[data-person]:visible")
            .filter({ hasText: "Nguyễn Văn An" }),
    ).toContainText("Son Tra group (fake) (Lead)");

    // The A-Z bar narrows the search: given names (the last word) with B.
    const letters = page.getByRole("navigation", { name: "By first letter" });
    await letters.getByRole("link", { name: "B", exact: true }).click();
    await expect(page).toHaveURL(/initial=B/);
    await expect(names(page)).toContainText(["Nguyễn Văn Bình"]);
    await expect(names(page).filter({ hasText: "Nguyễn Văn An" })).toHaveCount(
        0,
    );
    // Letters without anyone are not links; "All" drops the letter and keeps the search.
    await expect(
        letters.getByRole("link", { name: "Z", exact: true }),
    ).toHaveCount(0);
    await letters.getByRole("link", { name: "All" }).click();
    await expect(page).toHaveURL(/\?q=nguyen\+van$/);

    // A filter applies as soon as it is chosen; on phones the filters fold.
    await page.getByRole("searchbox", { name: "Search" }).fill("");
    await expect(page).toHaveURL(/\/admin\/people$/);
    const fold = page.getByRole("button", { name: /^Filters/ });
    if (await fold.isVisible()) await fold.click();
    await page.getByLabel("Faith").selectOption("non_believer");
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
    await expect(page.getByLabel("Status")).toHaveValue("");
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
        const fold = page.getByRole("button", { name: /^Filters/ });
        if (await fold.isVisible()) await fold.click();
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

test("whoever edits members confirms consent from the list; others only read it", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const name = `Fake Consent ${testInfo.project.name} ${Date.now()}`;
    queryLocal(
        `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
    );
    const url = `/admin/people?q=${encodeURIComponent(name)}`;
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto(url);
        const row = page.locator("[data-person]:visible");
        await expect(row).toContainText("Not confirmed");
        await expect(row.getByRole("button")).toHaveCount(0);

        await context.clearCookies();
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(url);
        await row
            .getByRole("button", { name: `Confirm consent: ${name}` })
            .click();
        await expect(row).not.toContainText("Not confirmed");
        await expect(row).toContainText("Confirmed");
        await expect(
            row.getByRole("button", { name: /^Confirm consent/ }),
        ).toHaveCount(0);
        const [saved] = queryLocal<{ ok: boolean }>(
            `select consent_on is not null as ok from public.people where full_name = '${name}'`,
        );
        expect(saved.ok).toBe(true);
    } finally {
        queryLocal(
            `delete from public.people where full_name = '${name}' returning id`,
        );
    }
});
