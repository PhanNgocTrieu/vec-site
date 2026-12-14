import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { vietnamToday } from "@/lib/attendance/dates";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 005 T010 (US5): yearly totals. Exclusive: one test moves the attendance start date.
// Seed (11-attendance.sql): attendance starts 75 days ago, with Sunday and cell group rolls.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const thisYear = Number(vietnamToday().slice(0, 4));
const row = (page: import("@playwright/test").Page, name: string) =>
    page.locator("[data-summary-person]").filter({ hasText: name });

test("the Secretary reads the Sunday totals and downloads the Excel file", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/attendance/summary");
    await expect(
        page.getByRole("heading", { name: `Sunday service, ${thisYear}` }),
    ).toBeVisible();
    const totals = page.getByRole("region", { name: "Sunday totals" });
    await expect(totals).toContainText("Sunday services recorded");
    await expect(
        row(page, "Phạm Thị Hoa").locator("[data-present]"),
    ).toHaveText(/^\d+$/);

    const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link", { name: "Download Excel" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(
        `Attendance Sunday service ${thisYear}.xlsx`,
    );
    const bytes = readFileSync((await download.path())!);
    // An xlsx file is a zip archive.
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
});

test('a year before the attendance start date shows "-"', async ({
    page,
    context,
    baseURL,
}) => {
    const before = queryLocal<{ start_date: string }>(
        "select start_date::text from public.attendance_settings",
    )[0].start_date;
    queryLocal(
        `update public.attendance_settings set start_date = '${thisYear + 1}-01-01' returning 1`,
    );
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto(
            `/admin/attendance/summary?year=${thisYear}&kind=small_group`,
        );
        const hoa = row(page, "Phạm Thị Hoa");
        await expect(hoa.locator("[data-present]")).toHaveText("-");
        await expect(hoa.locator("[data-absent]")).toHaveText("-");
    } finally {
        queryLocal(
            `update public.attendance_settings set start_date = '${before}' returning 1`,
        );
    }
});

test("Core Team sees only the groups reporting to them or that they lead; a lead their own", async ({
    page,
    context,
    baseURL,
}) => {
    // The fake Deacon (Vietnamese) leads Son Tra.
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/attendance/summary?kind=small_group");
    await expect(row(page, "Đặng Đức Đạt")).toHaveCount(1);
    await expect(row(page, "Phạm Thị Hoa")).toHaveCount(0);

    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/attendance/summary?kind=small_group");
    await expect(row(page, "Phạm Thị Hoa")).toHaveCount(1);
    await expect(row(page, "Đặng Đức Đạt")).toHaveCount(0);

    // Someone who reads no attendance is turned away, page and file alike.
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/attendance/summary");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
    const res = await page.request.get(
        "/admin/attendance/summary/export?kind=sunday",
    );
    expect(res.status()).toBe(403);
});
