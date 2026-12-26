import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// The dashboard (spec-structure.md 3.1): figures, invoices waiting for approval, the next
// 2 months of plans, fund balances and a 6-month chart, read through the same RLS as their
// own pages; shortcuts by permission; an empty state without admin access.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("Core Team sees the real member count and the add shortcut", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { level: 1, name: "Tổng quan" }),
    ).toBeVisible();
    const members = page.getByRole("link", { name: /^Tín hữu \d/ });
    // Other tests add and remove accounts, and with them members, at the same time.
    await expect(async () => {
        const [{ active }] = queryLocal<{ active: number }>(
            "select count(*)::int as active from public.people where activity = 'active'",
        );
        await page.reload();
        await expect(members).toContainText(String(active), { timeout: 2_000 });
    }).toPass({ timeout: 45_000 });
    await expect(members).toHaveAttribute("href", "/admin/people");
    await expect(page.getByRole("link", { name: /^Thêm người/ })).toBeVisible();
});

test("Staff see the figures but not the add shortcut", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin");
    await expect(page.getByRole("link", { name: /^Members \d/ })).toBeVisible();
    await expect(
        page.getByRole("link", { name: /^Departments \d/ }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: /^Cell groups \d/ }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Funds" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Add a person/ })).toHaveCount(
        0,
    );
    await expect(
        page.getByRole("link", { name: /^Invite a user/ }),
    ).toHaveCount(0);
});

test("the System admin gets the invite shortcut", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin");
    await page.getByRole("link", { name: /^Invite a user/ }).click();
    await expect(page).toHaveURL(/\/admin\/users\/invite$/);
});

// Every active position has admin access (Personnel too): the "no responsibility
// assigned yet" state is kept in the page for a position without it.
test("Personnel without a responsibility see the dashboard, not the empty state", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
    await expect(
        page.getByRole("heading", { name: "No responsibility assigned yet" }),
    ).toHaveCount(0);
});

test("figures, invoices waiting, the week's plans and the funds match the database", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const [db] = queryLocal<{
        departments: number;
        cell_groups: number;
        pending: number;
        general: string;
    }>(
        `select
            (select count(*)::int from public.groups
              where kind = 'ministry' and archived_at is null) as departments,
            (select count(*)::int from public.groups
              where kind = 'small_group' and archived_at is null) as cell_groups,
            (select count(*)::int from public.expense_requests
              where status = 'pending') as pending,
            (select coalesce(sum(public.finance_signed_amount(t.kind, t.amount)), 0)::text
               from public.finance_transactions t join public.funds f on f.id = t.fund_id
              where f.name_en = 'General fund (fake)' and t.voided_at is null) as general`,
    );
    // A plan two days ahead, so the week is not empty; removed afterwards.
    const slug = `dashboard-week-${testInfo.project.name}-${Date.now()}`;
    queryLocal(
        `insert into public.plans (title, starts_at, ends_at)
         values ('${slug} (fake)',
                 now() + interval '2 days', now() + interval '3 days')
         returning id`,
    );
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin");

        const figures = page.getByRole("region", { name: "Figures" });
        await expect(
            figures.getByRole("link", { name: /^Departments/ }),
        ).toContainText(String(db.departments));
        await expect(
            figures.getByRole("link", { name: /^Cell groups/ }),
        ).toContainText(String(db.cell_groups));
        await expect(
            figures.getByRole("link", { name: /^Programs running/ }),
        ).toHaveAttribute("href", "/admin/plans");

        const invoices = page.getByRole("region", {
            name: "Waiting for approval",
        });
        await expect(invoices).toContainText(
            `${db.pending} invoice${db.pending === 1 ? " is" : "s are"} waiting`,
        );
        await invoices.getByRole("link", { name: /Guitar strings/ }).click();
        await expect(page).toHaveURL(/\/admin\/invoices\/[0-9a-f-]{36}$/);
        await page.goBack();

        const week = page.getByRole("region", { name: "Upcoming programs" });
        await expect(
            week.getByRole("link", { name: new RegExp(`^${slug} \\(fake\\)`) }),
        ).toBeVisible();

        const funds = page.getByRole("region", { name: "Funds" });
        const balance = new Intl.NumberFormat("en-US").format(
            Number(db.general),
        );
        await expect(
            funds.getByRole("definition").filter({ hasText: balance }),
        ).toHaveCount(1);
        const chart = funds.getByRole("figure", {
            name: "General fund (fake)",
        });
        await chart.getByText("Show the figures").click();
        await expect(
            chart
                .getByRole("table", {
                    name: "Income and expense of General fund (fake) by month",
                })
                .getByRole("row"),
        ).toHaveCount(7);
    } finally {
        queryLocal(
            `delete from public.plans where title = '${slug} (fake)' returning id`,
        );
    }
});

test("Vietnamese dashboard shows the week and the funds in Vietnamese", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("region", { name: "Chương trình sắp tới" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Chờ duyệt" })).toBeVisible();
    const funds = page.getByRole("region", { name: "Quỹ" });
    await expect(
        funds.getByRole("heading", {
            name: "Thu chi theo quỹ, 6 tháng gần nhất",
        }),
    ).toBeVisible();
});
