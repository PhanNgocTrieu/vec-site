import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { openMenuSection } from "./helpers/admin-menu";
import { queryLocal } from "./helpers/db";
import { signedInClient, signInAs } from "./helpers/supabase-session";

// The finance overview shows totals to every admin user (all hold finance.view). Figures come from the fake ledger
// (fake-data/seed/10-finance.sql), read back here with SQL so other tests may add rows.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const GENERAL = "eeeeeeee-0000-4000-8000-000000000101";

function generalBalance(): number {
    const [{ balance }] = queryLocal<{ balance: number }>(
        `select coalesce(sum(public.finance_signed_amount(kind, amount)), 0)::bigint as balance
         from public.finance_transactions
         where fund_id = '${GENERAL}' and voided_at is null`,
    );
    return Number(balance);
}

test("Staff see the totals of each fund, and the finance entries of the menu", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const mobile = testInfo.project.name === "mobile";
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/finance");
    await expect(
        page.getByRole("heading", { level: 1, name: "Finance overview" }),
    ).toBeVisible();
    const balance = new Intl.NumberFormat("en-US").format(generalBalance());

    if (mobile) {
        // Phones list the funds as cards (010 plan D6).
        await expect(
            page
                .getByRole("region", { name: /^Funds/ })
                .getByRole("listitem")
                .filter({ hasText: "General fund (fake)" }),
        ).toContainText(`₫${balance}`);
    } else {
        const row = page
            .getByRole("table", { name: /each fund/ })
            .locator(`[data-fund="${GENERAL}"]`);
        await expect(row).toContainText("General fund (fake)");
        await expect(row.getByRole("cell").last()).toHaveText(balance);

        // One Finance entry in the menu; its tabs: no settings for Staff.
        const menu = page
            .getByRole("navigation", { name: "Admin menu" })
            .first();
        await expect(
            menu.getByRole("link", { name: "Finance" }),
        ).toHaveAttribute("aria-current", "page");
        const tabs = page.getByRole("navigation", { name: "Finance sections" });
        await expect(tabs.getByRole("link", { name: "Settings" })).toHaveCount(
            0,
        );
        await expect(tabs.getByRole("link", { name: "Reports" })).toBeVisible();
    }

    // The list shows totals only; entries and donors are inside one fund.
    await expect(page.getByText("Bank transfer gift (fake)")).toHaveCount(0);

    // Opening a fund swaps the list for that fund's own money in and out.
    await page
        .getByRole("link", { name: "Missions fund (fake)" })
        .locator("visible=true")
        .first()
        .click();
    await expect(page).toHaveURL(/fund=eeeeeeee-0000-4000-8000-000000000102/);
    await expect(
        page.getByRole("heading", { level: 1, name: "Missions fund (fake)" }),
    ).toBeVisible();
    // The fake entries are in November 2026.
    await page.goto(
        "/admin/finance?fund=eeeeeeee-0000-4000-8000-000000000102&month=2026-11",
    );
    await expect(
        page.getByText("Sunday service (fake)").locator("visible=true").first(),
    ).toBeVisible();
    await expect(page.getByText("Electricity and water (fake)")).toHaveCount(0);
    await expect(page.getByTestId("month-totals")).toBeVisible();
});

test("Personnel see the totals and move between years", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
    await page.goto("/admin/finance?year=2026");
    await expect(
        page.getByRole("heading", { level: 1, name: "Finance overview" }),
    ).toBeVisible();
    await expect(
        page.getByText("General fund (fake)").locator("visible=true").first(),
    ).toBeVisible();
    await page.goto("/admin/finance?year=2025");
    await expect(page.getByRole("link", { name: "Next year" })).toHaveAttribute(
        "href",
        "/admin/finance?year=2026",
    );
});

test("Staff read the finance tables but write nothing", async () => {
    const { supabase } = await signedInClient(fakeUsers.secretary);
    for (const table of [
        "finance_transactions",
        "funds",
        "money_accounts",
    ] as const) {
        const { data, error } = await supabase
            .from(table)
            .select("id")
            .limit(1);
        expect(error, table).toBeNull();
        expect(data, table).toHaveLength(1);
    }
    const { error } = await supabase
        .from("funds")
        .insert({ name_vi: "Quỹ không được thêm", sort_order: 99 });
    expect(error).not.toBeNull();
    const summary = await supabase.rpc("finance_summary", { p_year: 2026 });
    expect(summary.error).toBeNull();
    expect(
        (summary.data as { fund_id: string }[]).some(
            (r) => r.fund_id === GENERAL,
        ),
    ).toBe(true);
});

test("an account without admin access is sent away from the overview", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(
        context,
        `finance-noaccess-${Date.now()}@vision-fake.test`,
        baseURL!,
    );
    await page.goto("/admin/finance");
    await expect(page).not.toHaveURL(/\/admin\/finance$/);
});

test("from the overview to Expense requests, only Expense requests stays marked in the menu", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(
        testInfo.project.name === "mobile",
        "the phone menu is a drawer; the same component, checked on desktop",
    );
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/finance");
    const menu = page.getByRole("navigation", { name: "Admin menu" }).first();
    await openMenuSection(menu, "Invoice");
    await menu.getByRole("link", { name: "Expense requests" }).click();
    await expect(page).toHaveURL(/\/admin\/invoices$/);
    await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(
        menu.getByRole("link", { name: "Expense requests" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
        menu.getByRole("link", { name: "Finance" }),
    ).not.toHaveAttribute("aria-current", "page");
});

test("the figures fit their cards on laptop and phone widths", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    const widths =
        test.info().project.name === "mobile" ? [360] : [1024, 1100, 1280];
    for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of ["/admin/finance?year=2026", "/admin"]) {
            await page.goto(path);
            const values = page.locator("[data-stat-value]");
            await expect(values.first()).toBeVisible();
            // No figure is wider than its card's text column (bug: ₫49,300,0… clipped at ~1100 px).
            const overflowing = await values.evaluateAll((els) =>
                els
                    .filter((el) => {
                        const box = el.getBoundingClientRect();
                        const card = el.closest("a, div.rounded-card")!;
                        return (
                            el.scrollWidth > el.clientWidth + 1 ||
                            box.right > card.getBoundingClientRect().right
                        );
                    })
                    .map((el) => el.textContent),
            );
            expect(overflowing, `${path} at ${width}px`).toEqual([]);
        }
    }
});

test("finance is one menu entry with tabs; Settings only for those who manage funds", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "same on a phone");
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto("/admin/finance");
    const menu = page.getByRole("navigation", { name: "Admin menu" }).first();
    // One entry for finance, not one per page.
    for (const name of ["Reports", "Finance settings"])
        await expect(menu.getByRole("link", { name })).toHaveCount(0);
    const tabs = page.getByRole("navigation", { name: "Finance sections" });
    await expect(tabs.getByRole("link")).toHaveText([
        "Overview",
        "Reports",
        "Settings",
    ]);
    await expect(tabs.getByRole("link", { name: "Overview" })).toHaveAttribute(
        "aria-current",
        "page",
    );

    // A tab opens its page and is the only one marked; the menu entry stays marked.
    await tabs.getByRole("link", { name: "Reports" }).click();
    await expect(page).toHaveURL(/\/admin\/finance\/reports$/);
    await expect(tabs.locator('[aria-current="page"]')).toHaveText("Reports");
    await expect(menu.getByRole("link", { name: "Finance" })).toHaveAttribute(
        "aria-current",
        "page",
    );
    // Entry pages belong to the Overview tab (a fund's detail).
    await page.goto("/admin/finance/entries/new");
    await expect(tabs.locator('[aria-current="page"]')).toHaveText("Overview");
    await page.goto("/admin/finance/settings");
    await expect(tabs.locator('[aria-current="page"]')).toHaveText("Settings");

    // Personnel read finance but do not manage it: no Settings tab.
    const staff = await context.browser()!.newContext();
    await signInAs(staff, fakeUsers.leader, baseURL!);
    const staffPage = await staff.newPage();
    await staffPage.goto("/admin/finance/reports");
    await expect(
        staffPage
            .getByRole("navigation", { name: "Finance sections" })
            .getByRole("link"),
    ).toHaveText(["Overview", "Reports"]);
    await staff.close();
});
