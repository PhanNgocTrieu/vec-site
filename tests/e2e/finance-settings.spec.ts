import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 006 T008 (spec US1): finance settings. Funds, money accounts and the Treasury group for
// fund managers (Treasurer, Core Team, Head Unit); categories for the Treasurer only;
// opening balances for whoever records. Names are unique per run and project, so the
// desktop and mobile runs do not meet. Nothing can be deleted, so the rows stay (fake
// data on Supabase local).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const unique = (project: string) => `${project}-${Date.now()}`;

// Next keeps pages visited earlier in the DOM, hidden (Cache Components): a label can
// match a field of the form opened before. Only the visible one is this page's.
const field = (page: Page, label: string, exact = false) =>
    page.getByLabel(label, { exact }).locator("visible=true");

test("the Treasurer adds, edits, stops and resumes a fund, then gives it an opening balance", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const name = `Quỹ thử ${unique(testInfo.project.name)}`;
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/finance/settings");
    await page.getByRole("link", { name: "Thêm quỹ" }).click();
    await field(page, "Tên tiếng Việt").fill(name);
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã thêm quỹ.");

    const funds = page.getByRole("region", { name: /^Quỹ/ });
    const row = funds.getByRole("listitem").filter({ hasText: name });
    await expect(row).toContainText("Đang dùng");

    // Edit: an English name too.
    await row.getByRole("link", { name: `Sửa ${name}` }).click();
    await field(page, "Tên tiếng Anh").fill(`${name} EN`);
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("status")).toContainText("Đã lưu quỹ.");

    // Stop using it (with a confirmation), then use it again.
    await row.getByRole("button", { name: `Ngưng dùng ${name}` }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Ngưng dùng" })
        .click();
    await expect(row).toContainText("Ngưng dùng");
    await row.getByRole("button", { name: `Dùng lại ${name}` }).click();
    await expect(row).toContainText("Đang dùng");

    // Its opening balance: a ledger entry of kind opening.
    await page.getByRole("link", { name: "Thêm số dư đầu kỳ" }).click();
    await field(page, "Quỹ", true).selectOption({ label: name });
    await field(page, "Số tiền (VND)").fill("1.5");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByText("Nhập số nguyên đồng")).toBeVisible();
    await field(page, "Số tiền (VND)").fill("2.500.000");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(
        "Đã thêm số dư đầu kỳ.",
    );
    const [entry] = queryLocal<{ amount: number; kind: string }>(
        `select t.amount, t.kind from public.finance_transactions t
         join public.funds f on f.id = t.fund_id where f.name_vi = '${name}'`,
    );
    expect(entry).toEqual({ amount: 2500000, kind: "opening" });
});

test("the Treasurer adds a bank account with only its last four digits, and a category", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const id = unique(testInfo.project.name);
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/finance/settings/accounts/new");
    await field(page, "Loại").selectOption("bank");
    await field(page, "Tên", true).fill(`TK thử ${id}`);
    await field(page, "Ngân hàng").fill("Fake Bank");
    await field(page, "4 số cuối của số tài khoản").fill("12a4");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByText("Nhập đúng 4 chữ số.")).toBeVisible();
    await field(page, "4 số cuối của số tài khoản").fill("9876");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(
        "Đã thêm tài khoản tiền.",
    );
    await expect(
        page.getByRole("listitem").filter({ hasText: `TK thử ${id}` }),
    ).toContainText("Fake Bank · tài khoản đuôi 9876");

    await page.getByRole("link", { name: "Thêm loại" }).click();
    await field(page, "Dùng cho").selectOption("expense");
    await field(page, "Tên tiếng Việt").fill(`Loại thử ${id}`);
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đã thêm loại.");
    await expect(
        page.getByRole("listitem").filter({ hasText: `Loại thử ${id}` }),
    ).toContainText("Chi");
});

test("only one fund receives offerings", async ({ page, context, baseURL }) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto(
        "/admin/finance/settings/funds/eeeeeeee-0000-4000-8000-000000000102",
    );
    await field(page, "Tiền dâng buổi nhóm vào quỹ này").check();
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "Đã có quỹ khác nhận tiền dâng.",
    );
});

test("Core Team manages funds but not categories; the Secretary cannot open the settings", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/finance/settings");
    await expect(
        page.getByRole("heading", { level: 1, name: "Cài đặt tài chính" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Thêm quỹ" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Thêm loại" })).toHaveCount(0);
    await expect(
        page.getByRole("link", { name: "Thêm số dư đầu kỳ" }),
    ).toHaveCount(0);
    await expect(
        page.getByRole("combobox", { name: "Ban Thủ Quỹ" }),
    ).toBeVisible();
    await page.goto("/admin/finance/settings/categories/new");
    await expect(page).toHaveURL(/\/admin\/forbidden/);

    await context.clearCookies();
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/finance/settings");
    await expect(page).toHaveURL(/\/admin\/forbidden/);
});
