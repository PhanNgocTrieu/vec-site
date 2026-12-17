import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import {
    personPage,
    signInAs,
    signedInClient,
} from "./helpers/supabase-session";

// Expense requests. A group lead (English) asks, a Core Team member (Vietnamese)
// approves, the Head Unit (English) pays from the Building fund, and the lead sees it
// paid. Nobody reviews their own request. Purposes are unique per run and
// project; requests are never deleted (fake data on Supabase local).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const BUILDING = "eeeeeeee-0000-4000-8000-000000000103";
const MEDIA_TEAM_NAME = "Media Team";

const field = (page: Page, label: string, exact = false) =>
    page.getByLabel(label, { exact }).locator("visible=true");

test("a lead asks, a Core Team member approves, the Head Unit pays, the lead sees it paid", async ({
    page,
    context,
    browser,
    baseURL,
}, testInfo) => {
    const purpose = `Two microphones ${testInfo.project.name}-${Date.now()}`;
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/finance/requests");
    await page.getByRole("link", { name: "New request" }).click();
    await hydrated(page, "main form");
    await page.getByRole("button", { name: "Send the request" }).click();
    await expect(page.getByText("Say what the money is for.")).toBeVisible();
    await field(page, "What is the money for?").fill(purpose);
    await field(page, "About how much (VND)").fill("1,200,000");
    await field(page, "Ministry or small group (optional)").selectOption({
        label: MEDIA_TEAM_NAME,
    });
    await page.getByRole("button", { name: "Send the request" }).click();
    await expect(page.getByRole("status")).toContainText("Request sent.");
    await expect(page.getByRole("main")).toContainText("Waiting for review");
    const id = new URL(page.url()).pathname.split("/").pop()!;

    const reviewer = await personPage(
        browser,
        testInfo,
        fakeUsers.deacon,
        baseURL!,
    );
    try {
        await reviewer.page.goto("/admin/finance/requests");
        await reviewer.page
            .getByRole("region", { name: /^Chờ bạn duyệt/ })
            .getByRole("link", { name: new RegExp(purpose) })
            .click();
        await hydrated(reviewer.page, "#request-review");
        await reviewer.page
            .getByRole("button", { name: "Duyệt", exact: true })
            .click();
        await expect(reviewer.page.getByRole("status")).toContainText(
            "Đã duyệt đề nghị.",
        );
        await expect(reviewer.page.getByRole("main")).toContainText(
            "Đã duyệt, chờ chi",
        );
    } finally {
        await reviewer.context.close();
    }

    const payer = await personPage(
        browser,
        testInfo,
        fakeUsers.pastoral,
        baseURL!,
    );
    try {
        await payer.page.goto(`/admin/finance/requests/${id}`);
        await hydrated(payer.page, "#request-pay");
        await expect(field(payer.page, "Amount paid (VND)")).toHaveValue(
            "1,200,000",
        );
        await field(payer.page, "Amount paid (VND)").fill("1,150,000");
        await field(payer.page, "From fund").selectOption(BUILDING);
        await payer.page
            .getByRole("button", { name: "Record the payment" })
            .click();
        await expect(payer.page.getByRole("status")).toContainText(
            "Payment recorded.",
        );
        await expect(
            payer.page.getByRole("link", { name: "Ledger entry" }),
        ).toBeVisible();
    } finally {
        await payer.context.close();
    }
    const [paid] = queryLocal<{
        amount: number;
        kind: string;
        fund_id: string;
    }>(
        `select t.amount, t.kind, t.fund_id from public.expense_requests r
         join public.finance_transactions t on t.id = r.transaction_id
         where r.id = '${id}'`,
    );
    expect(paid).toEqual({
        amount: 1150000,
        kind: "expense",
        fund_id: BUILDING,
    });

    // The lead sees it paid, with its ledger entry (every admin user reads finance).
    await page.goto(`/admin/finance/requests/${id}`);
    await expect(page.getByRole("main")).toContainText("Paid");
    await expect(page.getByRole("main")).toContainText("Paid by");
    await expect(
        page.getByRole("link", { name: "Ledger entry" }),
    ).toBeVisible();
});

test("a rejected request shows its reason to the person who asked", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const purpose = `New chairs ${testInfo.project.name}-${Date.now()}`;
    const { supabase: lead } = await signedInClient(fakeUsers.leader);
    const sent = await lead.rpc("submit_expense_request", {
        p_purpose: purpose,
        p_amount_estimate: 3000000,
    });
    expect(sent.error).toBeNull();

    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto(`/admin/finance/requests/${sent.data}`);
    await hydrated(page, "#request-review");
    await page.getByRole("button", { name: "Từ chối", exact: true }).click();
    await page.getByRole("button", { name: "Từ chối đề nghị" }).click();
    await expect(page.getByText("Hãy ghi lý do.")).toBeVisible();
    await field(page, "Vì sao từ chối?").fill("Đã có ghế dự phòng");
    await page.getByRole("button", { name: "Từ chối đề nghị" }).click();
    await expect(page.getByRole("status")).toContainText("Đã từ chối đề nghị.");

    const { data } = await lead
        .from("expense_requests")
        .select("status, reject_reason")
        .eq("id", sent.data!)
        .single();
    expect(data).toEqual({
        status: "rejected",
        reject_reason: "Đã có ghế dự phòng",
    });
});

test("nobody reviews their own request", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const { supabase: deacon } = await signedInClient(fakeUsers.deacon);
    const sent = await deacon.rpc("submit_expense_request", {
        p_purpose: `Own request ${testInfo.project.name}-${Date.now()}`,
        p_amount_estimate: 500000,
    });
    expect(sent.error).toBeNull();

    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto(`/admin/finance/requests/${sent.data}`);
    await expect(page.getByRole("main")).toContainText("Bạn hủy được");
    await expect(
        page.getByRole("button", { name: "Duyệt", exact: true }),
    ).toHaveCount(0);
    const own = await deacon.rpc("review_expense_request", {
        p_id: sent.data!,
        p_approve: true,
        p_reason: "",
        p_version: 1,
    });
    expect(own.error?.code).toBe("42501");

    // The requester may cancel it while it waits.
    await page.getByRole("button", { name: "Hủy đề nghị" }).click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Hủy đề nghị" })
        .click();
    await expect(page.getByRole("status")).toContainText("Đã hủy đề nghị.");
});
