import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// 004 T026 (spec v1.3 US5, plan D24): group leads and deputies view every group
// read-only: members and roles, no contact details, no edit controls, no profile links.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: the fake Leader leads Hai Chau; Son Tra is led by Nguyễn Văn An.
const SON_TRA = "dddddddd-0000-4000-8000-000000000002";

test("a group lead views another group's members and roles, read-only", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/cell-groups");
    await expect(
        page.getByRole("link", { name: "Son Tra group (fake)" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Add group" })).toHaveCount(0);
    // Lead names of other groups, read through group_roster().
    await expect(
        page.locator("[data-group]", { hasText: "Son Tra group (fake)" }),
    ).toContainText("Lead: Nguyễn Văn An");

    await page.goto(`/admin/groups/${SON_TRA}`);
    const members = page.getByRole("region", { name: "Members", exact: true });
    await expect(members.locator("[data-member]")).toHaveCount(4);
    await expect(members).toContainText("Nguyễn Văn An · Lead");
    await expect(members.getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(page.getByRole("form")).toHaveCount(0);
    await expect(page.getByRole("main")).not.toContainText("0900");
    await expect(page.getByRole("main")).not.toContainText("@vision-fake.test");
});
