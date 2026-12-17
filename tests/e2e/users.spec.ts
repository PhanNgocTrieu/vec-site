import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// User list and filters (Settings, System admin only). Other specs create throwaway
// accounts without responsibilities while this runs, so exact lists are checked only for
// filters those accounts cannot match.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// The list is a table on wide screens and cards on phones: look only at the visible one.
// Retrying assertions: right after a full page load the dev server's CSS may not be applied yet.
const listed = (page: Page) => page.locator("[data-user-name]:visible");

test.describe("as System admin", () => {
    test.beforeEach(async ({ context, baseURL }) => {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
    });

    test("lists every fake account with position, responsibilities and status", async ({
        page,
    }) => {
        await page.goto("/admin/users");
        await expect(
            page.getByRole("heading", { name: "Users" }),
        ).toBeVisible();
        const row = (name: string) =>
            page.locator("[data-user]:visible").filter({
                has: page.locator("[data-user-name]", {
                    hasText: new RegExp(`^${name}$`),
                }),
            });
        for (const user of Object.values(fakeUsers)) {
            await expect(row(user.fullName)).toHaveCount(1);
        }
        await expect(row("Fake Deacon")).toContainText(
            "deacon@vision-fake.test",
        );
        await expect(row("Fake Deacon")).toContainText("Active");
        await expect(row("Fake Staff No Responsibility")).toContainText(
            "Personnel",
        );
        await expect(row("Fake System Admin")).toContainText("System admin");
        await expect(row("Fake Disabled Deacon")).toContainText("Disabled");
        await expect(row("Fake Invited Leader")).toContainText("Invited");
    });

    test("filters from the form, by responsibility", async ({ page }) => {
        await page.goto("/admin/users");
        await page
            .getByLabel("Responsibility")
            .selectOption({ label: "System admin" });
        await page.getByRole("button", { name: "Filter" }).click();
        await expect(page).toHaveURL(/[?&]responsibility=system_admin/);
        // Other tests may add a System admin meanwhile (bootstrap-admin): no exact count.
        await expect(
            listed(page).filter({ hasText: "Fake System Admin" }),
        ).toHaveCount(1);
        await expect(
            listed(page).filter({ hasText: "Fake Deacon" }),
        ).toHaveCount(0);

        await page.getByRole("link", { name: "Clear filters" }).click();
        await expect(page).toHaveURL(/\/admin\/users$/);
        await expect(listed(page).nth(11)).toBeVisible();
    });

    const cases: [string, string[]][] = [
        ["position=deacon", ["Fake Deacon", "Fake Disabled Deacon"]],
        ["position=staff&responsibility=system_admin", ["Fake System Admin"]],
        ["position=deacon&status=disabled", ["Fake Disabled Deacon"]],
        ["position=pastoral_team&status=active", ["Fake Pastoral Team"]],
    ];
    for (const [query, expected] of cases) {
        test(`filters ?${query}`, async ({ page }) => {
            await page.goto(`/admin/users?${query}`);
            await expect(listed(page)).toHaveText(expected);
        });
    }

    test("no match shows a clear empty state; unknown filter values are ignored", async ({
        page,
    }) => {
        await page.goto("/admin/users?position=pastoral_team&status=invited");
        await expect(
            page.getByText("No users match these filters."),
        ).toBeVisible();
        await expect(page.locator("[data-user]")).toHaveCount(0);

        await page.goto("/admin/users?position=bishop&status=banned");
        await expect(listed(page).nth(11)).toBeVisible();
        await expect(
            page.getByRole("link", { name: "Clear filters" }),
        ).toHaveCount(0);
    });
});

// Only the System admin manages users: the Head Unit and Core Team are refused too.
for (const key of ["pastoral", "coreLeader", "deacon", "leader"] as const) {
    test(`${key} cannot open the list`, async ({ page, context, baseURL }) => {
        await signInAs(context, fakeUsers[key], baseURL!);
        await page.goto("/admin/users");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        await expect(page.locator("table")).toHaveCount(0);
    });
}
