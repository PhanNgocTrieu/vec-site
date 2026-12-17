import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs, signedInClient } from "./helpers/supabase-session";

// The ledger. A Core Team member (Vietnamese, finance.record) records income with a
// donor, an expense above the fund's balance (after a warning), corrects and voids it,
// and records a transfer. Each run uses its own fund, so the totals other tests check
// do not move. Nothing is deleted, so the rows stay (fake data on Supabase local).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const CASH = "eeeeeeee-0000-4000-8000-000000000201";
const BANK = "eeeeeeee-0000-4000-8000-000000000202";

// Next keeps pages visited earlier in the DOM, hidden (Cache Components): a label can
// match a field of the form opened before. Only the visible one is this page's.
const field = (page: Page, label: string, exact = false) =>
    page.getByLabel(label, { exact }).locator("visible=true");

test("a Core Team member records income with a donor, an expense over the balance, corrects, voids and transfers", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const run = `${testInfo.project.name}-${Date.now()}`;
    const fundName = `Quỹ sổ thử ${run}`;
    const [{ id: fund }] = queryLocal<{ id: string }>(
        `insert into public.funds (name_vi, sort_order) values ('${fundName}', 90) returning id`,
    );
    await signInAs(context, fakeUsers.deacon, baseURL!);

    // Income with a named donor, looked up by name.
    await page.goto("/admin/finance/ledger");
    await page.getByRole("link", { name: "Ghi thu chi" }).click();
    await hydrated(page, "#tx-form");
    await field(page, "Quỹ", true).selectOption(fund);
    await field(page, "Tài khoản tiền").selectOption(CASH);
    await field(page, "Số tiền (VND)").fill("500.000");
    await field(page, "Nội dung (không bắt buộc)").fill(`Dâng ${run}`);
    await field(page, "Tìm người theo tên").fill("Bích");
    await page.getByRole("button", { name: "Tìm" }).click();
    await page.getByRole("button", { name: "Chọn Trần Thị Bích" }).click();
    await page
        .getByRole("button", { name: "Ghi Trần Thị Bích là người dâng" })
        .click();
    await page.getByRole("button", { name: "Ghi", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã ghi bút toán.");
    await expect(page.getByRole("main")).toContainText("Trần Thị Bích");

    // An expense above what the fund holds: a warning, then recorded anyway.
    await page.goto("/admin/finance/ledger/new?kind=expense");
    await hydrated(page, "#tx-form");
    await field(page, "Quỹ", true).selectOption(fund);
    await field(page, "Tài khoản tiền").selectOption(CASH);
    await field(page, "Số tiền (VND)").fill("800.000");
    await field(page, "Nội dung (không bắt buộc)").fill(`Chi ${run}`);
    await page.getByRole("button", { name: "Ghi", exact: true }).click();
    const warning = page.getByRole("alertdialog");
    await expect(warning).toContainText("500.000");
    await warning.getByRole("button", { name: "Vẫn ghi" }).click();
    await expect(page.getByRole("status")).toContainText("Đã ghi bút toán.");
    const expenseUrl = page.url().split("?")[0];

    // Corrected in an open month; the audit log keeps before and after.
    await page.getByRole("link", { name: "Sửa", exact: true }).click();
    await hydrated(page, "#tx-form");
    await field(page, "Số tiền (VND)").fill("300.000");
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã lưu bút toán.");
    await expect(page.getByRole("main")).toContainText("300.000");

    // Voided with a reason: it stays, struck through, and stops counting.
    await page.getByRole("button", { name: "Hủy bút toán" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Hủy bút toán" }).click();
    await expect(dialog).toContainText("Hãy ghi lý do.");
    await dialog.getByLabel("Lý do").fill("Ghi nhầm quỹ");
    await dialog.getByRole("button", { name: "Hủy bút toán" }).click();
    await expect(page.getByRole("status")).toContainText("Đã hủy bút toán.");
    await expect(page.getByRole("note")).toContainText("Ghi nhầm quỹ");
    await expect(
        page.getByRole("link", { name: "Sửa", exact: true }),
    ).toHaveCount(0);
    const expenseId = expenseUrl.split("/").pop()!;
    const [voided] = queryLocal<{ amount: number; void_reason: string }>(
        `select amount, void_reason from public.finance_transactions where id = '${expenseId}'`,
    );
    expect(voided).toEqual({ amount: 300000, void_reason: "Ghi nhầm quỹ" });

    // Cash paid into the bank: a matching pair.
    await page.goto("/admin/finance/ledger/transfer");
    await hydrated(page, "main form");
    await field(page, "Từ quỹ").selectOption(fund);
    await field(page, "Từ tài khoản tiền").selectOption(CASH);
    await field(page, "Đến quỹ").selectOption(fund);
    await field(page, "Đến tài khoản tiền").selectOption(BANK);
    await field(page, "Số tiền (VND)").fill("200.000");
    await page.getByRole("button", { name: "Ghi chuyển quỹ" }).click();
    await expect(page.getByRole("status")).toContainText("Đã ghi chuyển quỹ.");
    const pair = queryLocal<{ kind: string; account_id: string }>(
        `select kind, account_id from public.finance_transactions
         where fund_id = '${fund}' and transfer_id is not null order by kind`,
    );
    expect(pair).toEqual([
        { kind: "transfer_in", account_id: BANK },
        { kind: "transfer_out", account_id: CASH },
    ]);

    // The fund holds the gift only: 500.000 (the expense is voided; the transfer nets 0).
    const [{ balance }] = queryLocal<{ balance: number }>(
        `select sum(public.finance_signed_amount(kind, amount))::bigint as balance
         from public.finance_transactions where fund_id = '${fund}' and voided_at is null`,
    );
    expect(Number(balance)).toBe(500000);
});

test("Staff read the ledger and its donors but record nothing", async ({
    page,
    context,
    baseURL,
}) => {
    const [{ id }] = queryLocal<{ id: string }>(
        `select id from public.finance_transactions
         where description = 'Bank transfer gift (fake)'`,
    );
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto(`/admin/finance/ledger/${id}`);
    await expect(page.getByRole("main")).toContainText("Trần Thị Bích");
    await expect(
        page.getByRole("link", { name: "Correct", exact: true }),
    ).toHaveCount(0);

    await page.goto("/admin/finance/ledger");
    await expect(
        page.getByRole("heading", { level: 1, name: "Ledger" }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: "Record income or expense" }),
    ).toHaveCount(0);

    await page.goto("/admin/finance/ledger/new");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);

    const { supabase } = await signedInClient(fakeUsers.secretary);
    const { error } = await supabase.from("finance_transactions").insert({
        fund_id: "eeeeeeee-0000-4000-8000-000000000101",
        account_id: CASH,
        kind: "income",
        amount: 1000,
        occurred_on: "2026-01-01",
    });
    expect(error).not.toBeNull();
});
