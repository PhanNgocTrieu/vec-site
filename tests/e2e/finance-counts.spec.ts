import {
    expect,
    test,
    type Browser,
    type Page,
    type TestInfo,
} from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs, signedInClient } from "./helpers/supabase-session";

// 006 T009 (spec US2, US3): an offering count on a phone. One counter (Vietnamese) makes
// it, a second (English) checks it, the Treasurer (Vietnamese) posts it. Services are
// unique per run and project, so the desktop and mobile runs do not meet. Counts are
// never deleted, so the rows stay (fake data on Supabase local).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const unique = (project: string) => `${project}-${Date.now()}`;

// Next keeps pages visited earlier in the DOM, hidden (Cache Components): a label can
// match a field of the form opened before. Only the visible one is this page's.
const field = (page: Page, label: string, exact = false) =>
    page.getByLabel(label, { exact }).locator("visible=true");

/** A second person's browser, on the same device as the project (phone or desktop). */
async function personPage(
    browser: Browser,
    testInfo: TestInfo,
    user: (typeof fakeUsers)[keyof typeof fakeUsers],
    baseURL: string,
) {
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } =
        testInfo.project.use;
    const context = await browser.newContext({
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        baseURL,
    });
    await signInAs(context, user, baseURL);
    return { context, page: await context.newPage() };
}

test("two people count: no self-confirm, a mismatch goes back, then confirmed and posted", async ({
    page,
    context,
    baseURL,
    browser,
}, testInfo) => {
    const service = `Thờ phượng ${unique(testInfo.project.name)}`;

    // The counter makes the count: today, the offering fund first, one more fund.
    await signInAs(context, fakeUsers.counter, baseURL!);
    await page.goto("/admin/finance/counts");
    await page.getByRole("link", { name: "Lập biên bản" }).click();
    await field(page, "Buổi nhóm", true).fill(service);
    const amounts = field(page, "Tổng số tiền (VND)");
    await expect(field(page, "Quỹ", true).first()).toHaveValue(
        "eeeeeeee-0000-4000-8000-000000000101",
    );
    await amounts.first().fill("1.500.000");
    await page.getByRole("button", { name: "Thêm quỹ khác" }).click();
    await amounts.nth(1).fill("200000");
    await expect(
        page.getByText("1.700.000 ₫").locator("visible=true"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Gửi để xác nhận" }).click();
    await expect(page.getByRole("status")).toContainText(
        "Đã gửi biên bản để xác nhận.",
    );
    const id = new URL(page.url()).pathname.split("/").pop()!;

    // Their own count: no confirm button, and the database refuses too.
    await expect(page.getByText("Bạn không tự xác nhận")).toBeVisible();
    await expect(
        page.getByRole("button", { name: "Xác nhận số tiền" }),
    ).toHaveCount(0);
    const { supabase: counterApi } = await signedInClient(fakeUsers.counter);
    const self = await counterApi.rpc("confirm_offering_count", {
        p_id: id,
        p_version: 1,
    });
    expect(self.error?.code).toBe("42501");

    // The second counter finds another amount: a note is required, then it goes back.
    const second = await personPage(
        browser,
        testInfo,
        fakeUsers.multi,
        baseURL!,
    );
    try {
        await second.page.goto("/admin/finance/counts");
        await second.page
            .getByRole("region", { name: /^Waiting for a second person/ })
            .getByRole("link", { name: new RegExp(service) })
            .click();
        await expect(
            second.page.getByRole("region", { name: "Amounts", exact: true }),
        ).toContainText("₫1,700,000");
        await second.page
            .getByRole("button", { name: "It does not match" })
            .click();
        const sendBack = second.page.getByRole("button", {
            name: "Send back to Fake Offering Counter",
        });
        await sendBack.click();
        await expect(
            second.page.getByText("Say what does not match."),
        ).toBeVisible();
        await field(second.page, "What is different?").fill(
            "I counted 1,450,000 for the General fund.",
        );
        await sendBack.click();
        await expect(second.page.getByRole("status")).toContainText(
            "Sent back to the person who counted.",
        );

        // The counter sees the note and corrects the amount; it waits again.
        await page.reload();
        await expect(page.getByRole("note")).toContainText(
            "I counted 1,450,000",
        );
        await page.getByRole("link", { name: "Sửa biên bản" }).click();
        await field(page, "Tổng số tiền (VND)").first().fill("1.450.000");
        await page.getByRole("button", { name: "Lưu", exact: true }).click();
        await expect(page.getByRole("status")).toContainText(
            "Đã lưu biên bản.",
        );
        await expect(
            page.getByRole("region", { name: "Số tiền", exact: true }),
        ).toContainText("1.650.000 ₫");

        // The second counter confirms the corrected amounts.
        await second.page.goto(`/admin/finance/counts/${id}`);
        await expect(
            second.page.getByRole("region", { name: "Amounts", exact: true }),
        ).toContainText("₫1,650,000");
        await second.page
            .getByRole("button", { name: "Confirm the amounts" })
            .click();
        await expect(second.page.getByRole("status")).toContainText(
            "Count confirmed.",
        );
        await expect(second.page.getByRole("main")).toContainText(
            "Confirmed by Fake Media And Counter",
        );
    } finally {
        await second.context.close();
    }

    // The Treasurer posts it into the cash box: one income entry per fund.
    const treasurer = await personPage(
        browser,
        testInfo,
        fakeUsers.treasurer,
        baseURL!,
    );
    try {
        await treasurer.page.goto("/admin/finance/counts");
        await treasurer.page
            .getByRole("region", { name: /^Đã xác nhận, chờ ghi sổ/ })
            .getByRole("link", { name: new RegExp(service) })
            .click();
        await field(treasurer.page, "Tài khoản tiền nhận").selectOption({
            label: "Cash box (fake)",
        });
        await treasurer.page
            .getByRole("button", { name: "Ghi sổ", exact: true })
            .click();
        await expect(treasurer.page.getByRole("status")).toContainText(
            "Đã ghi sổ biên bản.",
        );
        await expect(treasurer.page.getByRole("main")).toContainText(
            "Fake Treasurer ghi sổ",
        );
    } finally {
        await treasurer.context.close();
    }
    const entries = queryLocal<{ amount: number; kind: string }>(
        `select amount, kind from public.finance_transactions
         where offering_count_id = '${id}' order by amount`,
    );
    expect(entries).toEqual([
        { amount: 200000, kind: "income" },
        { amount: 1450000, kind: "income" },
    ]);
});

test("a count typed while offline stays on the form, then sends once back online", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const service = `Nhóm tối ${unique(testInfo.project.name)}`;
    await signInAs(context, fakeUsers.counter, baseURL!);
    await page.goto("/admin/finance/counts/new");
    await field(page, "Buổi nhóm", true).fill(service);
    await field(page, "Tổng số tiền (VND)").first().fill("750.000");

    await context.setOffline(true);
    await page.getByRole("button", { name: "Gửi để xác nhận" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "Dữ liệu bạn nhập vẫn còn",
    );
    await expect(field(page, "Buổi nhóm", true)).toHaveValue(service);
    await expect(field(page, "Tổng số tiền (VND)").first()).toHaveValue(
        "750.000",
    );

    await context.setOffline(false);
    await page.getByRole("button", { name: "Gửi để xác nhận" }).click();
    await expect(page.getByRole("status")).toContainText(
        "Đã gửi biên bản để xác nhận.",
    );
    const rows = queryLocal<{ status: string }>(
        `select status from public.offering_counts where service_name = '${service}'`,
    );
    expect(rows).toEqual([{ status: "pending" }]);
});
