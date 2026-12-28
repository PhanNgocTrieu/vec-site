import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// The mark of the current tab or menu entry slides over from the last one (decision 77).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

/** The mark inside the current entry of a group: did it slide, and does it fill its place. */
async function mark(page: Page, nav: string) {
    const el = page
        .getByRole("navigation", { name: nav, exact: true })
        .locator("[aria-current] [data-slide-mark]");
    await expect(el).toHaveCount(1);
    return el.evaluate(async (m) => {
        const sliding = m.getAnimations();
        const distance = getComputedStyle(m).getPropertyValue("--slide-x");
        await Promise.all(sliding.map((a) => a.finished));
        return {
            slid: "sliding" in (m as HTMLElement).dataset,
            distance,
            gap: Math.abs(
                m.getBoundingClientRect().width -
                    m.parentElement!.getBoundingClientRect().width,
            ),
        };
    });
}

test("the mark slides between tabs and stays on the current one", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/plans");
    const tabs = page.getByRole("navigation", {
        name: "Programs views",
        exact: true,
    });
    expect((await mark(page, "Programs views")).slid).toBe(false);
    await tabs.getByRole("link", { name: "List", exact: true }).click();
    await expect(
        tabs.getByRole("link", { name: "List", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    const moved = await mark(page, "Programs views");
    expect(moved.slid).toBe(true);
    expect(parseFloat(moved.distance)).toBeLessThan(0);
    expect(moved.gap).toBeLessThan(1);
});

test("the menu mark slides to the page someone opens; with reduced motion it is there at once", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "sidebar on desktop");
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin");
    const menu = page.locator("aside [data-slide-group]");
    const mark = menu.locator("[aria-current] [data-slide-mark]");
    const calendar = menu.getByRole("link", { name: "Calendar", exact: true });
    await calendar.click();
    await expect(calendar).toHaveAttribute("aria-current", "page");
    await expect(mark).toHaveCount(1);
    await expect(mark).toHaveAttribute("data-sliding", "");

    await page.emulateMedia({ reducedMotion: "reduce" });
    const duration = await mark.evaluate(
        (el) => getComputedStyle(el).animationDuration,
    );
    expect(parseFloat(duration)).toBeLessThan(0.001);
});
