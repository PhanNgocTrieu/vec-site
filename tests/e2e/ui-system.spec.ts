import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// 010 T006/T007: behaviour of the shared UI (spec US1–US4, edge cases): sticky table
// header, reduced motion, narrow screens, keyboard focus, the "saved" toast.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("the table header stays visible while the member list scrolls", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "phones show cards");
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto("/admin/people");
    const header = page.getByRole("columnheader").first();
    await expect(header).toBeVisible();
    const top = (await header.boundingBox())!.y;
    // Scrolled past where the header started: it stays at the top of the window.
    await page.evaluate((y) => window.scrollTo(0, y + 300), top);
    await expect
        .poll(async () => (await header.boundingBox())?.y ?? -1)
        .toBeLessThan(4);
    expect((await header.boundingBox())!.y).toBeGreaterThanOrEqual(0);
});

test("with reduced motion, buttons and cards do not animate", async ({
    page,
    context,
    baseURL,
}) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin");
    const card = page.getByRole("link", { name: /^Tín hữu \d/ });
    const duration = await card.evaluate(
        (el) => getComputedStyle(el).transitionDuration,
    );
    expect(parseFloat(duration)).toBeLessThan(0.001);
    // Neither do the rows of a list (spec decision 77).
    await page.goto("/admin/people");
    const row = page
        .locator("tbody > tr, [data-row]")
        .filter({ visible: true })
        .first();
    const animation = await row.evaluate(
        (el) => getComputedStyle(el).animationDuration,
    );
    expect(parseFloat(animation)).toBeLessThan(0.001);
});

for (const [path, as] of [
    ["/admin", "deacon"],
    ["/admin/people", "deacon"],
    ["/admin/finance", "sysadmin"],
    ["/", null],
] as const) {
    test(`no horizontal scroll at 320px on ${path}`, async ({
        page,
        context,
        baseURL,
    }) => {
        if (as) await signInAs(context, fakeUsers[as], baseURL!);
        await page.setViewportSize({ width: 320, height: 700 });
        await page.goto(path);
        const overflow = await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
    });
}

test("keyboard focus on a menu link is clearly visible", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "sidebar on desktop");
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin");
    const link = page.locator("aside").getByRole("link").first();
    await link.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    const shadow = await link.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).not.toBe("none");
});

test("the saved message shows, leaves the address and hides itself", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/people?done=added");
    const message = page.getByRole("status").filter({
        hasText: "Person added.",
    });
    await expect(message).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/people$/);
    await expect(message).toBeHidden({ timeout: 8000 });
});
