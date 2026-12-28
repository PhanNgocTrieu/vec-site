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
            `select concat_ws('|', sunday, opening_prayer, worship_leader, preacher, interpreter, logistics, welcoming) as row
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
        await page.goto(`/admin/schedule?month=${month}`);
        const table = page.getByRole("region", {
            name: /^(Phân công|Responsibility)/,
        });
        const rows = table.locator("[data-sunday]");
        await expect(rows).toHaveCount(5);
        await hydrated(page, "[data-sunday] input");
        const day = `${month}-01`;
        // The columns in the order the owner gave.
        const typed = {
            "Cầu nguyện khai lễ": "Fake Prayer",
            "Dẫn thờ phượng": "Fake Singer",
            "Người giảng": "Fake Guest",
            "Thông dịch": "Fake Interpreter",
            "Hậu cần": "Fake One, Fake Two",
            "Chào đón": "Fake Greeter",
        };
        const cells = rows.first().getByRole("combobox");
        await expect(cells).toHaveCount(6);
        for (const [i, [field, value]] of Object.entries(typed).entries()) {
            await expect(cells.nth(i)).toHaveAccessibleName(
                new RegExp(`^${field}, `),
            );
            await cells.nth(i).fill(value);
        }
        await cells.last().blur();
        await expect
            .poll(sundays)
            .toEqual([
                `${day}|Fake Prayer|Fake Singer|Fake Guest|Fake Interpreter|Fake One, Fake Two|Fake Greeter`,
            ]);
        await page.reload();
        await expect(cells.nth(4)).toHaveValue("Fake One, Fake Two");

        // Staff read it, with nothing to type into.
        await context.clearCookies();
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        // The old address still leads here, on the same month.
        await page.goto(`/admin/sermons?month=${month}`);
        await expect(page).toHaveURL(
            new RegExp(`/admin/schedule\\?month=${month}$`),
        );
        await expect(rows.first()).toContainText("Fake Greeter");
        await expect(page.locator("[data-sunday] input")).toHaveCount(0);
    } finally {
        clear();
    }
});
