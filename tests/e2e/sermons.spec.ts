import { fakeUsers } from "@fake-data/fixtures/users";
import { expect, test } from "@playwright/test";
import { hydrated } from "./helpers/hydration";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("the schedule lists who does what each Sunday of a month, and is typed into", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    // A month of its own per project, so parallel runs do not share rows.
    const month = testInfo.project.name === "desktop" ? "2041-09" : "2041-12";
    const sundays = () =>
        queryLocal<{ row: string }>(
            `select concat_ws('|', sunday, title, scripture, preacher, interpreter, logistics, welcoming) as row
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
        const table = page.getByRole("region", {
            name: /^(Phân công|Responsibility)/,
        });
        const rows = table.locator("[data-sunday]");
        const sermons = page
            .getByRole("region", { name: /^Bài giảng/ })
            .locator("[data-sunday]");
        await expect(sermons).toHaveCount(5);
        await expect(rows).toHaveCount(5);
        await hydrated(page, "[data-sunday] input");
        const day = `${month}-01`;
        // The columns in the order the owner gave.
        const typed = {
            "Người giảng": "Fake Guest",
            "Thông dịch": "Fake Interpreter",
            "Hậu cần": "Fake One, Fake Two",
            "Chào đón": "Fake Greeter",
        };
        const cells = rows.first().getByRole("combobox");
        await expect(cells).toHaveCount(4);
        for (const [i, [field, value]] of Object.entries(typed).entries()) {
            await expect(cells.nth(i)).toHaveAccessibleName(
                new RegExp(`^${field}, `),
            );
            await cells.nth(i).fill(value);
        }
        await sermons.first().locator("input").nth(0).fill("Fake sermon");
        await sermons.first().locator("input").nth(1).fill("Fake 1:1");
        await sermons.first().locator("input").nth(1).blur();
        await expect
            .poll(sundays)
            .toEqual([
                `${day}|Fake sermon|Fake 1:1|Fake Guest|Fake Interpreter|Fake One, Fake Two|Fake Greeter`,
            ]);
        await page.reload();
        await expect(cells.nth(2)).toHaveValue("Fake One, Fake Two");
        await expect(sermons.first().locator("input").first()).toHaveValue(
            "Fake sermon",
        );

        // Staff read it, with nothing to type into.
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto(`/admin/sermons?month=${month}`);
        await expect(rows.first()).toContainText("Fake Greeter");
        await expect(page.locator("[data-sunday] input")).toHaveCount(0);
    } finally {
        clear();
    }
});
