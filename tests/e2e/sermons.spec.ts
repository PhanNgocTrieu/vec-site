import { fakeUsers } from "@fake-data/fixtures/users";
import { expect, test } from "@playwright/test";
import { hydrated } from "./helpers/hydration";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("the sermon schedule lists the Sundays of a month and is typed into", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    // A month of its own per project, so parallel runs do not share rows.
    const month = testInfo.project.name === "desktop" ? "2041-09" : "2041-12";
    const sundays = () =>
        queryLocal<{ row: string }>(
            `select concat_ws('|', sunday, title, scripture, preacher, interpreter) as row
             from public.sermon_schedule where to_char(sunday, 'YYYY-MM') = '${month}'
             order by sunday`,
        ).map((r) => r.row);
    const clear = () =>
        queryLocal(
            `delete from public.sermon_schedule
             where to_char(sunday, 'YYYY-MM') = '${month}' returning id`,
        );
    clear();
    try {
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await page.goto(`/admin/sermons?month=${month}`);
        const rows = page.locator("[data-sunday]");
        await expect(rows).toHaveCount(5);
        await hydrated(page, "[data-sunday] input");
        const first = rows.first().locator("input");
        await first.nth(0).fill("Fake sermon");
        await first.nth(1).fill("Fake 1:1");
        await first.nth(2).fill("Fake Guest");
        await first.nth(3).fill("Fake Interpreter");
        await first.nth(3).blur();
        const day = `${month}-01`;
        await expect
            .poll(sundays)
            .toEqual([
                `${day}|Fake sermon|Fake 1:1|Fake Guest|Fake Interpreter`,
            ]);
        await page.reload();
        await expect(rows.first().locator("input").first()).toHaveValue(
            "Fake sermon",
        );

        // Staff read it, with nothing to type into.
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto(`/admin/sermons?month=${month}`);
        await expect(rows.first()).toContainText("Fake Guest");
        await expect(page.locator("[data-sunday] input")).toHaveCount(0);
    } finally {
        clear();
    }
});
