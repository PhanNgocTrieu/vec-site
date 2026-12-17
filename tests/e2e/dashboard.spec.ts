import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// The dashboard: figures by permission, read through the same RLS as the list pages;
// shortcuts by permission; an empty state without admin access.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("Core Team sees the real member count and the add shortcut", async ({
    page,
    context,
    baseURL,
}) => {
    const [{ active }] = queryLocal<{ active: number }>(
        "select count(*)::int as active from public.people where activity = 'active'",
    );
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("heading", { level: 1, name: "Tổng quan" }),
    ).toBeVisible();
    const members = page.getByRole("link", { name: /^Tín hữu \d/ });
    await expect(members).toContainText(String(active));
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
    await expect(page.getByRole("link", { name: /^Groups \d/ })).toBeVisible();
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
