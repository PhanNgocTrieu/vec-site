import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// 001 T021: user list and filters (spec US2; plan 4.3). Other specs create throwaway
// Leader accounts without titles or responsibilities while this runs, so exact lists are
// checked only for filters those accounts cannot match.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// The list is a table on wide screens and cards on phones: look only at the visible one.
// Retrying assertions: right after a full page load the dev server's CSS may not be applied yet.
const listed = (page: Page) => page.locator("[data-user-name]:visible");

test.describe("as System admin", () => {
    test.beforeEach(async ({ context, baseURL }) => {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
    });

    test("lists every fake account with titles, position, responsibilities and status", async ({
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
            "Deacon, Full-time Staff",
        );
        await expect(row("Fake Media And Counter")).toContainText(
            "Media, Offering counter",
        );
        await expect(row("Fake Disabled Deacon")).toContainText("Disabled");
        await expect(row("Fake Invited Leader")).toContainText("Invited");
    });

    test("filters from the form, by title", async ({ page }) => {
        await page.goto("/admin/users");
        await page.getByLabel("Title").selectOption({ label: "Deacon" });
        await page.getByRole("button", { name: "Filter" }).click();
        await expect(page).toHaveURL(/[?&]title=/);
        await expect(page.getByRole("status")).toHaveText("2 users");
        await expect(page.getByLabel("Title")).toHaveValue(/.+/);
        await expect(listed(page)).toHaveText([
            "Fake Deacon",
            "Fake Staff No Responsibility",
        ]);

        await page.getByRole("link", { name: "Clear filters" }).click();
        await expect(page).toHaveURL(/\/admin\/users$/);
        await expect(listed(page).nth(11)).toBeVisible();
    });

    const cases: [string, string[]][] = [
        ["position=deacon", ["Fake Deacon", "Fake Disabled Deacon"]],
        [
            "responsibility=offering_counter",
            ["Fake Media And Counter", "Fake Offering Counter"],
        ],
        [
            "position=staff&responsibility=media",
            ["Fake Media", "Fake Media And Counter"],
        ],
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

test("Pastoral Team can open the list", async ({ page, context, baseURL }) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
});

for (const key of ["deacon", "treasurer", "secretary", "media"] as const) {
    test(`${key} cannot open the list`, async ({ page, context, baseURL }) => {
        await signInAs(context, fakeUsers[key], baseURL!);
        await page.goto("/admin/users");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
        await expect(page.locator("table")).toHaveCount(0);
    });
}
