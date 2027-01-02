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
        const menu = row.getByRole("button", { name: `Actions for ${name}` });
        const item = page.getByRole("menuitem", { name: "Confirm consent" });
        await menu.click();
        await item.click();
        await expect(row).not.toContainText("Not confirmed");
        await expect(row).toContainText("Confirmed");
        await menu.click();
        await expect(
            page.getByRole("menuitem", { name: "Open the profile" }),
        ).toBeVisible();
        await expect(item).toHaveCount(0);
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

test("a person is edited from the list in a popup, without leaving the list", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}${Date.now()}`;
    const name = `Fake Quick ${tag}`;
    const [{ id }] = queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith, occupation) values ('${name}', 'believer', 'Fake baker') returning id`,
    );
    const url = `/admin/people?q=${tag}`;
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(url);
        const row = page.locator("[data-person]:visible");
        const edit = row.getByRole("button", { name: `Edit ${name}` });
        const dialog = page.getByRole("dialog");
        await edit.click();
        await dialog.getByLabel("Phone").fill("123");
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toContainText("at least 8 digits");
        await dialog.getByLabel("Phone").fill("0900 000 111");
        await dialog.getByLabel("Trung tín").selectOption("yes");
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toBeHidden();
        await expect(row).toContainText("0900 000 111");
        await expect(row).toContainText("Not confirmed");
        await expect(page).toHaveURL(new RegExp(`q=${tag}$`));
        // What the popup does not show is kept.
        const saved = () =>
            queryLocal<{ row: string }>(
                `select concat_ws('|', phone, faithful, occupation) as row from public.people where id = '${id}'`,
            )[0].row;
        expect(saved()).toBe("0900 000 111|t|Fake baker");

        // Someone else saved meanwhile: nothing is overwritten.
        await edit.click();
        queryLocal(
            `update public.people set phone = '0900 000 222' where id = '${id}' returning id`,
        );
        await dialog.getByLabel("Phone").fill("0900 000 333");
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog.getByRole("alert")).toContainText(
            "Someone else changed this profile",
        );
        expect(saved()).toContain("0900 000 222");
        await dialog.getByRole("link", { name: "Edit all details" }).click();
        await expect(page).toHaveURL(`/admin/people/${id}/edit`);
    } finally {
        queryLocal(`delete from public.people where id = '${id}' returning id`);
    }
});

test("a column heading sorts the list, again the other way; filters keep the sort", async ({
    page,
    context,
    baseURL,
    isMobile,
}) => {
    test.skip(isMobile, "phones show cards, without headings");
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/people");
    const heading = (name: string) =>
        page.getByRole("columnheader", { name, exact: true });
    await expect(heading("Name")).toHaveAttribute("aria-sort", "ascending");
    await heading("Name").getByRole("link").click();
    await expect(page).toHaveURL(/\?desc=1$/);
    await expect(heading("Name")).toHaveAttribute("aria-sort", "descending");
    await heading("Email").getByRole("link").click();
    await expect(page).toHaveURL(/\?sort=email$/);
    await page.getByLabel("Gender").selectOption("female");
    await expect(page).toHaveURL(/sort=email&gender=female$/);
    const emails = await page
        .locator("tbody [data-person] td:nth-of-type(2)")
        .allInnerTexts();
    const filled = emails.filter((e) => e !== "—");
    // People without an email come last.
    expect(emails.slice(0, filled.length)).toEqual(filled);
    // Search and filters fit on one line.
    const search = (await page.getByRole("searchbox").boundingBox())!;
    const gender = (await page.getByLabel("Gender").boundingBox())!;
    expect(gender.y).toBeCloseTo(search.y, 0);
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\?sort=email$/);
});
