import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Calendar (spec 3.1b, decisions 23 and 32): plans and weekly meeting times of a month; a click
// shows an item, a double click opens its page. Adds its own group and plan (exclusive:
// other tests count groups and plans).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("plans and meeting times on the month; click shows, double click opens", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name}-${Date.now()}`;
    const [group] = queryLocal<{ id: string }>(
        `insert into public.groups (kind, name_en, name_vi, meeting_weekday, meeting_start, meeting_end)
         values ('small_group', 'Calendar group ${tag} (fake)', 'Nhóm lịch ${tag} (giả)', 3, '19:00', '21:00')
         returning id`,
    );
    const [event] = queryLocal<{ id: string; month: string }>(
        `insert into public.plans (title_en, title_vi, starts_at, ends_at, location)
         values ('Calendar event ${tag} (fake)', 'Kế hoạch lịch ${tag} (giả)',
                 ((current_date + 1) + time '09:30') at time zone 'Asia/Ho_Chi_Minh',
                 ((current_date + 1) + time '11:00') at time zone 'Asia/Ho_Chi_Minh', 'Fake hall')
         returning id, to_char(current_date + 1, 'YYYY-MM') as month`,
    );
    try {
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.goto(`/admin/calendar?month=${event.month}`);
        await expect(
            page.getByRole("heading", { level: 1, name: "Calendar" }),
        ).toBeVisible();

        const visible = page.locator("[data-calendar-item]:visible");
        // The group meets every Wednesday: 4 or 5 times in a month.
        const meetings = visible.filter({
            hasText: `Calendar group ${tag} (fake)`,
        });
        expect(await meetings.count()).toBeGreaterThanOrEqual(4);
        await expect(meetings.first()).toContainText("19:00–21:00");

        // One click: details, no navigation.
        const item = visible.filter({
            hasText: `Calendar event ${tag} (fake)`,
        });
        await expect(item).toContainText("09:30");
        await item.click();
        const selected = page.getByRole("region", { name: "Selected item" });
        await expect(selected).toContainText("Fake hall");
        await expect(page).toHaveURL(/\/admin\/calendar/);
        await expect(
            selected.getByRole("link", { name: "Open the plan" }),
        ).toHaveAttribute("href", `/admin/plans/${event.id}`);

        // Double click: the page where it is edited.
        await meetings.first().dblclick();
        await expect(page).toHaveURL(`/admin/groups/${group.id}`);

        // Enter on a focused item follows it too.
        await page.goBack();
        await page
            .locator("[data-calendar-item]:visible")
            .filter({ hasText: `Calendar event ${tag} (fake)` })
            .focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(`/admin/plans/${event.id}`);
    } finally {
        queryLocal(
            `delete from public.plans where id = '${event.id}' returning id`,
        );
        queryLocal(
            `delete from public.groups where id = '${group.id}' returning id`,
        );
    }
});

test("Vietnamese calendar: month in Vietnamese", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/calendar?month=2026-12");
    await expect(
        page.getByRole("heading", { name: "tháng 12 năm 2026" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Tháng sau" }).click();
    await expect(page).toHaveURL(/month=2027-01/);
});
