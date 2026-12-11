import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { readSheet } from "read-excel-file/node";
import { fakeUsers } from "@fake-data/fixtures/users";
import { hydrated } from "./helpers/hydration";
import { personPage, signInAs } from "./helpers/supabase-session";

// 006 T013 (spec US9, US10; plan D16–D18): finance reports. November 2026 of the fake
// seed is closed, so its numbers never move while other tests write into December.
// General fund in November: opening entries 25,000,000; income 5,500,000; spending
// 3,800,000; 1,000,000 moved to Missions; closing 25,700,000; one gift voided.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const GENERAL = "eeeeeeee-0000-4000-8000-000000000101";
const NOVEMBER = "/admin/finance/reports?period=month&month=2026-11";

async function download(page: Page, link: string) {
    const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link", { name: link }).click(),
    ]);
    const path = await file.path();
    const rows = (await readSheet(readFileSync(path))) as unknown[][];
    return { name: file.suggestedFilename(), rows };
}

test("the Treasurer reads a closed month: funds, categories, voided entries, comments", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/finance/reports");
    await expect(
        page.getByRole("heading", { name: "Báo cáo tài chính", level: 1 }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Tháng", exact: true }),
    ).toHaveAttribute("aria-current", "true");

    await page.goto(NOVEMBER);
    await expect(page.locator("[data-period-status]")).toContainText(
        "Đã khóa sổ",
    );
    await expect(page.locator("[data-period-status]")).toContainText(
        "Fake Treasurer",
    );
    const funds = page.getByRole("region", { name: /Các quỹ/ });
    const general = funds
        .locator(`[data-fund="${GENERAL}"]`)
        .locator("visible=true");
    if (await general.count()) {
        // Wide screens: the table row.
        await expect(general).toContainText("25.000.000");
        await expect(general).toContainText("5.500.000");
        await expect(general).toContainText("3.800.000");
        await expect(general).toContainText("25.700.000");
    } else {
        // Phones: the card.
        await expect(funds).toContainText("25.700.000");
    }
    await expect(
        page.getByRole("region", { name: "Thu theo loại" }),
    ).toContainText("Dâng hiến khác");
    await expect(
        page.getByRole("region", { name: /Bút toán đã hủy/ }),
    ).toContainText("Nhập trùng với khoản ngày 10/11.");
    const comments = page.getByRole("region", { name: "Bình luận" });
    await expect(comments).toContainText("Fake reply: yes");
    await expect(comments).toContainText("Fake Core Team Leader");
    await expect(comments).toContainText("Fake Treasurer (bạn)");
});

test("comments and checking: the Core Team Leader asks and checks, the Treasurer answers, Core Team reads", async ({
    page,
    context,
    browser,
    baseURL,
}, testInfo) => {
    // A month of its own for each run and project: each person checks a month once.
    const run = `${testInfo.project.name}-${Date.now()}`;
    const year = 2000 + Math.floor(Math.random() * 25);
    const month = `${year}-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}`;
    const url = `/admin/finance/reports?period=month&month=${month}`;

    await signInAs(context, fakeUsers.coreLeader, baseURL!);
    await page.goto(url);
    const comments = page.getByRole("region", { name: "Comments" });
    await expect(comments).toContainText("No comments yet.");
    await hydrated(page, "#report-comments");
    await comments.getByRole("button", { name: "Post comment" }).click();
    await expect(comments.getByRole("alert")).toHaveText(
        "Write something first.",
    );
    await comments
        .getByLabel("Write a comment")
        .fill(`Why is rent higher? (fake ${run})`);
    await comments.getByRole("button", { name: "Post comment" }).click();
    await expect(comments.locator("[data-comment]")).toHaveCount(1);
    await expect(comments).toContainText(`Why is rent higher? (fake ${run})`);
    await expect(comments).toContainText("Fake Core Team Leader (you)");

    const review = page.getByRole("region", { name: "Checked" });
    await expect(review).toContainText(
        "Nobody has marked this month as checked yet.",
    );
    await review.getByRole("button", { name: "Mark as checked" }).click();
    await expect(review).toContainText("Checked by Fake Core Team Leader");
    await expect(
        review.getByRole("button", { name: "Mark as checked" }),
    ).toHaveCount(0);

    // The Treasurer answers.
    const treasurer = await personPage(
        browser,
        testInfo,
        fakeUsers.treasurer,
        baseURL!,
    );
    try {
        await treasurer.page.goto(url);
        await hydrated(treasurer.page, "#report-comments");
        const thread = treasurer.page.getByRole("region", {
            name: "Bình luận",
        });
        await expect(thread).toContainText(`Why is rent higher? (fake ${run})`);
        await thread
            .getByLabel("Viết bình luận")
            .fill(`Trả lời giả: thêm tiền điện ${run}`);
        await thread.getByRole("button", { name: "Gửi bình luận" }).click();
        await expect(thread.locator("[data-comment]")).toHaveCount(2);
    } finally {
        await treasurer.context.close();
    }

    // A Core Team member the Treasury team does not report to reads, but does not write.
    const deacon = await personPage(
        browser,
        testInfo,
        fakeUsers.deacon,
        baseURL!,
    );
    try {
        await deacon.page.goto(url);
        const thread = deacon.page.getByRole("region", { name: "Bình luận" });
        await expect(thread).toContainText(
            `Trả lời giả: thêm tiền điện ${run}`,
        );
        await expect(thread).toContainText("Thủ quỹ, Head Unit");
        await expect(thread.getByLabel("Viết bình luận")).toHaveCount(0);
        const checked = deacon.page.getByRole("region", { name: "Đối chiếu" });
        await expect(checked).toContainText(
            "Fake Core Team Leader đã đối chiếu",
        );
        await expect(checked.getByRole("button")).toHaveCount(0);
    } finally {
        await deacon.context.close();
    }
});

test("Excel files: the monthly report and the expenses of a quarter, with numbers that add up", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto(NOVEMBER);
    const report = await download(page, "Export Excel");
    expect(report.name).toBe("Finance report 2026-11.xlsx");
    const rows = report.rows;
    expect(rows[0][0]).toBe("Vision English Church");
    expect(rows[1][0]).toBe("Finance report: November 2026");
    expect(rows[3][0]).toBe("Exported by Fake Pastoral Team");
    const head = rows.findIndex((r) => r[0] === "Fund");
    expect(rows[head]).toEqual([
        "Fund",
        "Opening balance (VND)",
        "Opening entries (VND)",
        "Income (VND)",
        "Spending (VND)",
        "Transfers in (VND)",
        "Transfers out (VND)",
        "Closing balance (VND)",
    ]);
    const general = rows.find((r) => r[0] === "General fund (fake)");
    expect(general).toEqual([
        "General fund (fake)",
        0,
        25_000_000,
        5_500_000,
        3_800_000,
        0,
        1_000_000,
        25_700_000,
    ]);
    expect(rows.some((r) => r[5] === "Nhập trùng với khoản ngày 10/11.")).toBe(
        true,
    );

    await page.goto(
        "/admin/finance/reports?period=quarter&year=2026&quarter=4",
    );
    const expenses = await download(page, "Quarter expenses (Excel)");
    expect(expenses.name).toBe("Expenses 2026-Q4.xlsx");
    const lines = expenses.rows.slice(
        expenses.rows.findIndex((r) => r[0] === "Date") + 1,
    );
    const total = lines.at(-1)!;
    expect(total[0]).toBe("Total");
    const items = lines.slice(0, -1);
    expect(items.find((r) => r[4] === "November venue rent (fake)")?.[5]).toBe(
        3_000_000,
    );
    expect(items.reduce((s, r) => s + (r[5] as number), 0)).toBe(total[5]);
    expect(items[0][0]).toBeInstanceOf(Date);
});

test("the Vietnamese file has a Vietnamese name (spike S3)", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto(NOVEMBER);
    const file = await download(page, "Xuất Excel");
    expect(file.name).toBe("Báo cáo tài chính 2026-11.xlsx");
    expect(file.rows[1][0]).toBe("Báo cáo tài chính: tháng 11 năm 2026");
    expect(file.rows.some((r) => r[0] === "Quỹ tự trị (giả)")).toBe(true);
});

test("the print page names the church, period and exporter, and prints without the menu", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto(NOVEMBER);
    await page.getByRole("link", { name: "Print / PDF" }).click();
    await expect(page).toHaveURL(
        /\/admin\/finance\/reports\/print\?kind=report/,
    );
    const main = page.getByRole("main");
    await expect(main).toContainText("Vision English Church");
    await expect(
        page.getByRole("heading", {
            name: "Finance report: November 2026",
            level: 1,
        }),
    ).toBeVisible();
    await expect(main).toContainText("Exported by Fake Pastoral Team");
    await expect(
        main.getByRole("table", { name: /Opening balance, income/ }),
    ).toContainText("25,700,000");
    const printButton = page.getByRole("button", {
        name: "Print or save as PDF",
    });
    await expect(printButton).toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(printButton).toBeHidden();
    await expect(page.locator("header[data-print=hide]")).toBeHidden();
    await expect(
        page.getByRole("heading", { name: "Finance report: November 2026" }),
    ).toBeVisible();

    // The quarter's expenses, for the church.
    await page.emulateMedia({ media: "screen" });
    await page.goto(
        "/admin/finance/reports/print?kind=expenses&period=quarter&year=2026&quarter=4",
    );
    await expect(
        page.getByRole("heading", {
            name: "Expenses: Quarter 4, 2026",
            level: 1,
        }),
    ).toBeVisible();
    await expect(page.getByRole("main")).toContainText(
        "November venue rent (fake)",
    );
});

test("the year: a chart, twelve months and one fund at a time", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto(NOVEMBER);
    await page.getByRole("link", { name: "Year", exact: true }).click();
    await expect(page).toHaveURL(/period=year&year=2026/);
    await expect(
        page.getByRole("heading", { name: "Income and spending by month" }),
    ).toBeVisible();
    // November has money: its bars have a height; January has none.
    const november = await page
        .locator('[data-bars="2026-11-01"] [data-print="color"]')
        .first()
        .boundingBox();
    expect(november?.height ?? 0).toBeGreaterThan(20);
    const january = await page
        .locator('[data-bars="2026-01-01"] [data-print="color"]')
        .first()
        .boundingBox();
    expect(january?.height ?? 0).toBe(0);
    const months = page.getByRole("region", { name: /^By month/ });
    await expect(months.locator("tbody tr[data-month]")).toHaveCount(12);
    await months.getByRole("link", { name: "Missions fund (fake)" }).click();
    await expect(
        page.getByRole("heading", { name: "By month: Missions fund (fake)" }),
    ).toBeVisible();
    await expect(
        page
            .getByRole("region", { name: /^By month/ })
            .locator('[data-month="2026-11-01"]'),
    ).toContainText("300,000");
    // Back to a quarter keeps the year.
    await page.getByRole("link", { name: "Quarter", exact: true }).click();
    await expect(page).toHaveURL(/period=quarter&year=2026&quarter=4/);
});

test("people without the full finance view get neither the reports nor the files", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto(NOVEMBER);
    await expect(page).toHaveURL(/\/admin\/forbidden/);
    const file = await page.request.get(
        "/admin/finance/reports/export?kind=report&period=month&month=2026-11",
    );
    expect(file.status()).toBe(403);
    await page.goto(
        "/admin/finance/reports/print?kind=expenses&period=quarter&year=2026&quarter=4",
    );
    await expect(page).toHaveURL(/\/admin\/forbidden/);
});
