import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs, signedInClient } from "./helpers/supabase-session";

// 006 T011 (spec US8): closing and reopening a month. Exclusive: it closes this month,
// which every other finance test writes into. The month is open again at the end, even
// when the test fails.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// A December expense of the fake seed (10-finance.sql).
const DECEMBER_EXPENSE = "eeeeeeee-0000-4000-8000-000000000423";

const thisMonth = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })
        .format(new Date())
        .slice(0, 7);

test("the Treasurer closes the month, nothing changes in it, then a Core Team member reopens it with a reason", async ({
    page,
    context,
    browser,
    baseURL,
}) => {
    const month = thisMonth();
    test.skip(
        !queryLocal(
            `select 1 from public.finance_transactions where id = '${DECEMBER_EXPENSE}' and to_char(occurred_on, 'YYYY-MM') = '${month}'`,
        ).length,
        "the seed's December entries are not in this month",
    );
    try {
        await signInAs(context, fakeUsers.treasurer, baseURL!);
        await page.goto("/admin/finance/periods");
        const row = page
            .getByRole("listitem")
            .filter({ has: page.locator(`[data-month="${month}"]`) });
        await expect(row).toContainText("Đang mở");
        await hydrated(page, `[data-month="${month}"]`);
        await row.getByRole("button", { name: /^Khóa sổ/ }).click();
        const dialog = page.getByRole("alertdialog");
        await expect(dialog).toContainText("chỉ còn xem");
        await dialog.getByRole("button", { name: "Khóa sổ" }).click();
        await expect(page.getByRole("status")).toContainText(
            "Đã khóa sổ tháng.",
        );
        await expect(row).toContainText("Đã khóa");
        await expect(row).toContainText("Fake Treasurer khóa");

        // Closed: no correcting, no voiding, not even through the API.
        await page.goto(`/admin/finance/ledger/${DECEMBER_EXPENSE}`);
        await expect(page.getByRole("main")).toContainText("Tháng đã khóa");
        await expect(
            page.getByRole("link", { name: "Sửa", exact: true }),
        ).toHaveCount(0);
        await expect(
            page.getByRole("button", { name: "Hủy bút toán" }),
        ).toHaveCount(0);
        const { supabase } = await signedInClient(fakeUsers.treasurer);
        const update = await supabase
            .from("finance_transactions")
            .update({ amount: 1 })
            .eq("id", DECEMBER_EXPENSE)
            .select("id");
        expect(update.error?.code).toBe("55000");
        const insert = await supabase.from("finance_transactions").insert({
            occurred_on: `${month}-01`,
            kind: "income",
            fund_id: "eeeeeeee-0000-4000-8000-000000000101",
            account_id: "eeeeeeee-0000-4000-8000-000000000201",
            amount: 1000,
        });
        expect(insert.error?.code).toBe("55000");

        // A Core Team member reopens it; the reason is required and kept.
        const deacon = await browser.newContext();
        try {
            await signInAs(deacon, fakeUsers.deacon, baseURL!);
            const deaconPage = await deacon.newPage();
            await deaconPage.goto("/admin/finance/periods");
            const deaconRow = deaconPage
                .getByRole("listitem")
                .filter({ has: deaconPage.locator(`[data-month="${month}"]`) });
            await hydrated(deaconPage, `[data-month="${month}"]`);
            await expect(
                deaconRow.getByRole("button", { name: /^Khóa sổ/ }),
            ).toHaveCount(0);
            await deaconRow.getByRole("button", { name: /^Mở lại/ }).click();
            const reopen = deaconPage.getByRole("alertdialog");
            await reopen.getByRole("button", { name: "Mở lại" }).click();
            await expect(reopen).toContainText("Hãy ghi lý do.");
            await reopen.getByLabel("Lý do").fill("Sửa khoản chi ghi nhầm");
            await reopen.getByRole("button", { name: "Mở lại" }).click();
            await expect(deaconPage.getByRole("status")).toContainText(
                "Đã mở lại tháng.",
            );
            await expect(deaconRow).toContainText("Đang mở");
            await expect(deaconRow).toContainText("Fake Deacon mở lại");
            await expect(deaconRow).toContainText("Sửa khoản chi ghi nhầm");

            // T013: the report of the month says it was reopened, by whom and why.
            await deaconPage.goto(
                `/admin/finance/reports?period=month&month=${month}`,
            );
            await expect(
                deaconPage.locator("[data-period-status]"),
            ).toContainText("Đang mở");
            await expect(deaconPage.locator("[data-reopened]")).toContainText(
                "Fake Deacon: Sửa khoản chi ghi nhầm",
            );
        } finally {
            await deacon.close();
        }
    } finally {
        queryLocal(
            `update public.accounting_periods set closed_at = null, closed_by = null where month = '${month}-01' returning month`,
        );
    }
});
