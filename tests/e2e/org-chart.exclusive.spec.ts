import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T013, T022: the org chart (spec US6). Exclusive: it changes the fake Media account's
// language, gives and ends a Deacon term, changes a group lead and a reporting line, which parallel tests
// rely on. Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: Hai Chau group, Phạm Thị Hoa a plain member of it.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const HOA = "bbbbbbbb-0000-4000-8000-000000000004";
const MEDIA_EMAIL = fakeUsers.media.email;
// Seed (05-org-chart.sql): the Media Team reports to An; the deacons report to Dũng.
const AN = "bbbbbbbb-0000-4000-8000-000000000001";
const BICH = "bbbbbbbb-0000-4000-8000-000000000002";
const DUNG = "bbbbbbbb-0000-4000-8000-000000000006";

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
        // Manual terms in the Core Team; group leads and deputies in the Staff Team.
        await expect(holder(page, "Core Team", "Nguyễn Văn An")).toContainText(
            "Deacon / Core Team (since Jan 1, 2024)",
        );
        await expect(holder(page, "Staff Team", "Nguyễn Văn An")).toContainText(
            "Lead, Son Tra group (fake) (since Sep 1, 2024)",
        );
        await expect(holder(page, "Staff Team", "Lê Hoàng Long")).toContainText(
            "Lead, Hai Chau group (fake)",
        );
        await expect(holder(page, "Staff Team", "Hoàng Gia Huy")).toContainText(
            "Deputy, Hai Chau group (fake)",
        );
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
        await expect(holder(page, "Core Team", "Nguyễn Văn An")).toContainText(
            "Chấp sự / Core Team (từ 1 thg 1, 2024)",
        );
        await expect(
            holder(page, "Ban điều hành nhóm (Staff Team)", "Nguyễn Văn An"),
        ).toContainText("Trưởng Nhóm Sơn Trà (giả)");
        // The drawn chart in Vietnamese too (T022).
        const chart = page.locator("[data-chart] svg");
        await expect(chart).toHaveAccessibleName("Sơ đồ tổ chức");
        for (const text of [
            "Ban ngành",
            "Nhóm nhỏ",
            "Trưởng: Lê Hoàng Long",
            "Phó: Hoàng Gia Huy",
        ])
            await expect(chart).toContainText(text);
        await expect(chart).toContainText(
            /Hội chúng · \d+ người đang sinh hoạt/,
        );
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
        const deacon = page.getByRole("region", {
            name: "Deacon / Core Team",
            exact: true,
        });
        const add = deacon.getByRole("region", {
            name: "Give the role Deacon / Core Team to a person",
        });
        await add.getByLabel("Find a person by name").fill("Phạm Thị Hoa");
        await add.getByRole("button", { name: "Find" }).click();
        await add.getByRole("button", { name: "Choose Phạm Thị Hoa" }).click();
        await add.getByLabel("Start date").fill("2026-03-01");
        await add.getByRole("button", { name: "Give role" }).click();
        await expect(
            deacon.locator("[data-holder]").filter({
                has: page.getByRole("link", { name: "Phạm Thị Hoa" }),
            }),
        ).toContainText("since Mar 1, 2026");

        // A place in the chart does not change permissions: noted on the page.
        await expect(page.getByRole("main")).toContainText(
            "never changes anyone's sign-in permissions",
        );

        await page.goto("/admin/org-chart");
        await expect(holder(page, "Core Team", "Phạm Thị Hoa")).toContainText(
            "Deacon / Core Team (since Mar 1, 2026)",
        );

        // End the term: gone from the chart, kept in the history.
        await page.goto("/admin/org-chart/manage");
        const row = page
            .getByRole("region", { name: "Deacon / Core Team", exact: true })
            .locator("[data-holder]")
            .filter({ has: page.getByRole("link", { name: "Phạm Thị Hoa" }) });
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
        await expect(holder(page, "Core Team", "Phạm Thị Hoa")).toHaveCount(0);
        await board(page, "Core Team").getByText("Term history").click();
        await expect(
            page.getByRole("list", { name: "Term history of Core Team" }),
        ).toContainText(
            "Phạm Thị Hoa · Deacon / Core Team · Mar 1, 2026 – Nov 30, 2026",
        );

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
        await expect(holder(page, "Staff Team", "Phạm Thị Hoa")).toContainText(
            "Lead, Hai Chau group (fake)",
        );
        // The group's box in the drawn chart follows too (T022).
        await expect(page.locator("[data-chart] svg")).toContainText(
            /Hai Chau group \(fake\)Lead: Lê Hoàng Long,\s*Phạm Thị Hoa/,
        );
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

// 004 T022: the drawn chart (spec v1.2 US6, plan D22).
test("the drawn chart: tiers and lines, an image on phones, changes show on the next load", async ({
    page,
    context,
    baseURL,
}) => {
    try {
        // Signed out: no image.
        const anonymous = await page.request.get("/admin/org-chart/chart.svg", {
            maxRedirects: 0,
        });
        expect(anonymous.status()).toBe(401);
        // Signed in without org_chart.view: refused too.
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        const refused = await page.request.get("/admin/org-chart/chart.svg", {
            maxRedirects: 0,
        });
        expect(refused.status()).toBe(403);
        expect(await refused.text()).not.toContain("<svg");
        await context.clearCookies();

        await signInAs(context, fakeUsers.media, baseURL!);
        await page.goto("/admin/org-chart");
        const chart = page.locator("[data-chart] svg");
        await expect(chart).toHaveAccessibleName("Org chart");
        for (const text of [
            "Head Unit",
            "Core Team",
            "Võ Văn Dũng",
            "Ministries",
            "Small groups",
            "Lead: Lê Hoàng Long",
            "Deputy: Hoàng Gia Huy",
        ])
            await expect(chart).toContainText(text);
        // Exact counts are checked in pgTAP (19): other tests add people while this runs.
        await expect(chart).toContainText(/The Assembly · \d+ active people/);
        const [{ arrows }] = queryLocal<{ arrows: number }>(
            `select (select count(*) from public.groups where archived_at is null and reports_to_person_id is not null)::int
                + (select count(*) from public.board_terms where ended_on is null and reports_to_person_id is not null)::int as arrows`,
        );
        // One arrow per reporting line.
        await expect(chart.locator("polyline")).toHaveCount(arrows);
        await expect(chart).not.toContainText("@");

        // The image: built per request, never cached, no scripts.
        const image = await page.request.get("/admin/org-chart/chart.svg");
        expect(image.status()).toBe(200);
        expect(image.headers()["content-type"]).toContain("image/svg+xml");
        expect(image.headers()["cache-control"]).toContain("no-store");
        expect(await image.text()).toContain("Võ Văn Dũng");

        // Phones: an image that opens full size.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.reload();
        await expect(chart).toBeHidden();
        const img = page.getByRole("img", {
            name: "Org chart of the church (the same information is listed below)",
        });
        await expect(img).toBeVisible();
        await expect
            .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
            .toBeGreaterThan(0);
        await expect(
            page.getByRole("link", { name: /Org chart of the church/ }),
        ).toHaveAttribute("href", "/admin/org-chart/chart.svg");
        await page.setViewportSize({ width: 1280, height: 800 });

        // The Secretary moves the Media Team to Trần Thị Bích: the chart follows.
        await context.clearCookies();
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto("/admin/org-chart/manage");
        const lines = page.getByRole("region", {
            name: "Reporting lines of ministries and small groups",
        });
        const media = lines
            .locator("[data-group]")
            .filter({ hasText: "Media Team" });
        await expect(async () => {
            await media
                .getByLabel("Reports to, Media Team")
                .selectOption({ label: "Trần Thị Bích" });
            await media
                .getByRole("button", { name: "Save who Media Team reports to" })
                .click();
            await expect(media.getByRole("status")).toHaveText("Saved.", {
                timeout: 2_000,
            });
        }).toPass();
        const [{ id: mediaId, reports_to }] = queryLocal<{
            id: string;
            reports_to: string;
        }>(
            "select id::text, reports_to_person_id::text as reports_to from public.groups where name_en = 'Media Team'",
        );
        expect(reports_to).toBe(BICH);
        // The chart draws the Media Team's line to Bích now, no longer to An.
        await page.goto("/admin/org-chart");
        const mediaLine = page.locator(
            `[data-chart] polyline[data-from="group:${mediaId}"]`,
        );
        await expect(mediaLine).toHaveCount(1);
        await expect(mediaLine).toHaveAttribute(
            "data-to",
            new RegExp(`:${BICH}$`),
        );
        await page.goto("/admin/org-chart/manage");

        // Nobody reports to themselves: Bích is not offered for her own term.
        const bich = page
            .getByRole("region", { name: "Deacon / Core Team", exact: true })
            .locator("[data-holder]")
            .filter({ has: page.getByRole("link", { name: "Trần Thị Bích" }) });
        await expect(
            bich.getByLabel("Reports to, Trần Thị Bích").locator("option", {
                hasText: "Trần Thị Bích",
            }),
        ).toHaveCount(0);
        await expect(bich.getByLabel("Reports to, Trần Thị Bích")).toHaveValue(
            DUNG,
        );
    } finally {
        queryLocal(
            `update public.groups set reports_to_person_id = '${AN}' where name_en = 'Media Team' returning id`,
        );
    }
});
