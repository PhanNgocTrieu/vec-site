import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T013: the org chart (spec US6). Exclusive: it changes the fake Media account's
// language, gives and ends a Deacon term and changes a group lead, which parallel tests
// rely on. Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: Hai Chau group, Phạm Thị Hoa a plain member of it.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const HOA = "bbbbbbbb-0000-4000-8000-000000000004";
const MEDIA_EMAIL = fakeUsers.media.email;

const board = (page: Page, name: string) =>
    page.getByRole("region", { name, exact: true });
const holder = (page: Page, boardName: string, person: string) =>
    board(page, boardName).locator("[data-holder]").filter({ hasText: person });

test("Media reads the org chart in both languages, with names and roles only", async ({
    page,
    context,
    baseURL,
}) => {
    try {
        await signInAs(context, fakeUsers.media, baseURL!);
        await page.goto("/admin");
        await page
            .getByRole("navigation", { name: "Admin menu" })
            .getByRole("link", { name: "Org chart" })
            .click();
        await expect(
            page.getByRole("heading", { name: "Org chart", level: 1 }),
        ).toBeVisible();
        // Manual terms and the automatic group leads, one line per person.
        await expect(
            holder(page, "Leadership Board", "Nguyễn Văn An"),
        ).toContainText(
            "Deacon (since Jan 1, 2024); Lead, Son Tra group (fake) (since Sep 1, 2024)",
        );
        await expect(
            holder(page, "Leadership Board", "Lê Hoàng Long"),
        ).toContainText("Lead, Hai Chau group (fake)");
        // The extended board adds the deputies.
        await expect(
            holder(page, "Extended Staff Board", "Hoàng Gia Huy"),
        ).toContainText("Deputy, Hai Chau group (fake)");
        // No contact details, no links to profiles, no edit button.
        const main = page.getByRole("main");
        await expect(main).not.toContainText("@");
        await expect(main).not.toContainText("0900");
        await expect(main.locator('a[href^="/admin/people"]')).toHaveCount(0);
        await expect(
            page.getByRole("link", { name: "Edit org chart" }),
        ).toHaveCount(0);

        // The managing page is not for Media.
        await page.goto("/admin/org-chart/manage");
        await expect(page).toHaveURL(/\/admin\/forbidden$/);

        // In Vietnamese (the profile's language decides).
        queryLocal(
            `update public.profiles set locale = 'vi' where email = '${MEDIA_EMAIL}' returning id`,
        );
        await page.goto("/admin/org-chart");
        await expect(
            page.getByRole("heading", { name: "Sơ đồ tổ chức", level: 1 }),
        ).toBeVisible();
        await expect(
            holder(page, "Ban lãnh đạo", "Nguyễn Văn An"),
        ).toContainText(
            "Chấp sự (từ 1 thg 1, 2024); Trưởng Nhóm Sơn Trà (giả)",
        );
        await expect(board(page, "Ban nhân sự mở rộng")).toBeVisible();
    } finally {
        queryLocal(
            `update public.profiles set locale = 'en' where email = '${MEDIA_EMAIL}' returning id`,
        );
    }
});

test("the Secretary gives and ends a Deacon term; group lead changes show in the chart", async ({
    page,
    context,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto("/admin/org-chart");
        await page.getByRole("link", { name: "Edit org chart" }).click();
        await expect(
            page.getByRole("heading", { name: "Edit org chart" }),
        ).toBeVisible();

        // Give Phạm Thị Hoa the role Deacon from 1 March 2026.
        const deacon = page.getByRole("region", { name: "Deacon" });
        const add = deacon.getByRole("region", {
            name: "Give the role Deacon to a person",
        });
        await add.getByLabel("Find a person by name").fill("Phạm Thị Hoa");
        await add.getByRole("button", { name: "Find" }).click();
        await add.getByRole("button", { name: "Choose Phạm Thị Hoa" }).click();
        await add.getByLabel("Start date").fill("2026-03-01");
        await add.getByRole("button", { name: "Give role" }).click();
        await expect(
            deacon.locator("[data-holder]").filter({ hasText: "Phạm Thị Hoa" }),
        ).toContainText("since Mar 1, 2026");

        // A place in the chart does not change permissions: noted on the page.
        await expect(page.getByRole("main")).toContainText(
            "never changes anyone's sign-in permissions",
        );

        await page.goto("/admin/org-chart");
        await expect(
            holder(page, "Leadership Board", "Phạm Thị Hoa"),
        ).toContainText("Deacon (since Mar 1, 2026)");

        // End the term: gone from the chart, kept in the history.
        await page.goto("/admin/org-chart/manage");
        const row = page
            .getByRole("region", { name: "Deacon" })
            .locator("[data-holder]")
            .filter({ hasText: "Phạm Thị Hoa" });
        await row
            .getByLabel("End date of Phạm Thị Hoa's term")
            .fill("2026-11-30");
        await row
            .getByRole("button", { name: "End term of Phạm Thị Hoa" })
            .click();
        await page
            .getByRole("button", { name: "End term", exact: true })
            .click();
        await expect(row).toHaveCount(0);

        await page.goto("/admin/org-chart");
        await expect(
            holder(page, "Leadership Board", "Phạm Thị Hoa"),
        ).toHaveCount(0);
        await board(page, "Leadership Board").getByText("Term history").click();
        await expect(
            page.getByRole("list", {
                name: "Term history of Leadership Board",
            }),
        ).toContainText("Phạm Thị Hoa · Deacon · Mar 1, 2026 – Nov 30, 2026");

        // Make her Lead of the Hai Chau group: the chart follows on its own.
        await page.goto(`/admin/groups/${HAI_CHAU}`);
        // Checked on the server's answer (her old role moves to past members): a choice
        // made before the page finished loading is not sent, so choose again until it is.
        const role = page.getByLabel("Role of Phạm Thị Hoa");
        await expect(async () => {
            await role.selectOption("lead");
            await expect(
                page.getByRole("region", { name: "Past members" }),
            ).toContainText("Phạm Thị Hoa · Member", { timeout: 2_000 });
        }).toPass();
        await page.goto("/admin/org-chart");
        await expect(
            holder(page, "Leadership Board", "Phạm Thị Hoa"),
        ).toContainText("Lead, Hai Chau group (fake)");
    } finally {
        // Back to the seed: no Deacon term for Hoa, Hoa a plain member again.
        queryLocal(
            `delete from public.board_terms where person_id = '${HOA}' returning id`,
        );
        queryLocal(
            `delete from public.group_members where group_id = '${HAI_CHAU}' and person_id = '${HOA}' and created_at >= '${now}' returning id`,
        );
        queryLocal(
            `update public.group_members set ended_on = null where group_id = '${HAI_CHAU}' and person_id = '${HOA}' and role = 'member' returning id`,
        );
    }
});
