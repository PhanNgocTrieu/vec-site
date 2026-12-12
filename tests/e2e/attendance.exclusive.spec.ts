import { devices, expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import {
    addDays,
    isoWeekday,
    sundayOnOrBefore,
    vietnamToday,
} from "@/lib/attendance/dates";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// 005 T007–T009: taking attendance, the Secretary's Sunday service, newcomers, the start
// date. Exclusive: it writes meetings, marks and newcomers on shared seeded groups and
// changes the attendance start date. Everything is put back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
// Seed (fake-data/seed/04-groups.sql, 11-attendance.sql): the leader account leads Hai
// Chau; its seeded meetings are on Wednesdays; the most recent Sunday has no data.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const today = vietnamToday();
// A day within the 7 days with no seeded Hai Chau meeting.
const freeDay = isoWeekday(today) === 3 ? addDays(today, -1) : today;
const lastSunday = sundayOnOrBefore(today);

function dropMeeting(kind: string, group: string | null, date: string) {
    queryLocal(
        `delete from public.newcomer_visits where meeting_id in (select id from public.meetings where kind = '${kind}' and group_id ${group ? `= '${group}'` : "is null"} and meeting_date = '${date}') returning meeting_id`,
    );
    queryLocal(
        `delete from public.meetings where kind = '${kind}' and group_id ${group ? `= '${group}'` : "is null"} and meeting_date = '${date}' returning id`,
    );
}

test.describe("a group lead on a phone", () => {
    const { viewport, isMobile, hasTouch, deviceScaleFactor, userAgent } =
        devices["Pixel 7"];
    test.use({ viewport, isMobile, hasTouch, deviceScaleFactor, userAgent });

    test("taps who came; each tap is saved; a visitor is added (US1)", async ({
        page,
        context,
        baseURL,
    }) => {
        dropMeeting("small_group", HAI_CHAU, freeDay);
        try {
            await signInAs(context, fakeUsers.leader, baseURL!);
            await page.goto(
                `/admin/attendance?kind=small_group&group=${HAI_CHAU}&date=${freeDay}`,
            );
            await expect(
                page.getByRole("heading", { name: "Hai Chau group (fake)" }),
            ).toBeVisible();
            await expect(
                page.getByText("Not taken yet. Tap each person who came."),
            ).toBeVisible();

            const hoa = page.getByRole("button", { name: /Phạm Thị Hoa/ });
            await expect(hoa).toHaveAttribute("aria-pressed", "false");
            await hoa.click();
            await expect(hoa).toHaveAttribute("aria-pressed", "true");
            await expect(page.locator("[data-roll-count]")).toContainText(
                "1 present",
            );

            // Saved: still there after a reload.
            await page.reload();
            await expect(
                page.getByRole("button", { name: /Phạm Thị Hoa/ }),
            ).toHaveAttribute("aria-pressed", "true");

            // A visitor from another group.
            const add = page.getByRole("region", {
                name: "Add someone from outside the group",
            });
            await add.getByLabel("Find a person by name").fill("Võ Văn Dũng");
            await add.getByRole("button", { name: "Find" }).click();
            await add
                .getByRole("button", { name: "Choose Võ Văn Dũng" })
                .click();
            await add.getByRole("button", { name: "Mark present" }).click();
            const visitor = page.getByRole("button", { name: /Võ Văn Dũng/ });
            await expect(visitor).toHaveAttribute("aria-pressed", "true");
            await expect(visitor).toContainText("Visitor");
            await expect(page.locator("[data-roll-count]")).toContainText(
                "2 present",
            );

            // Tapping again marks absent.
            await page.getByRole("button", { name: /Phạm Thị Hoa/ }).click();
            await expect(
                page.getByRole("button", { name: /Phạm Thị Hoa/ }),
            ).toHaveAttribute("aria-pressed", "false");
            await expect(page.locator("[data-roll-count]")).toContainText(
                "1 present",
            );

            // No sideways scrolling on the phone.
            const wide = await page.evaluate(
                () =>
                    document.documentElement.scrollWidth >
                    document.documentElement.clientWidth,
            );
            expect(wide).toBe(false);
        } finally {
            dropMeeting("small_group", HAI_CHAU, freeDay);
        }
    });
});

test("a meeting older than 7 days is read only", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto(
        `/admin/attendance?kind=small_group&group=${HAI_CHAU}&date=${addDays(today, -10)}`,
    );
    await expect(page.getByRole("note")).toHaveText(
        "This meeting was more than 7 days ago. It can only be viewed.",
    );
    await expect(
        page.getByRole("button", { name: /Phạm Thị Hoa/ }),
    ).toBeDisabled();
    await expect(
        page.getByRole("region", {
            name: "Add someone from outside the group",
        }),
    ).toHaveCount(0);
});

test("at the Sunday service a lead sees only their own cell group's roll (US2)", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/attendance?kind=sunday");
    await expect(
        page.getByRole("heading", { name: "Hai Chau group (fake)" }),
    ).toBeVisible();
    await expect(
        page.getByText("you mark the members of your cell group"),
    ).toBeVisible();
    await expect(page.getByText("Son Tra group (fake)")).toHaveCount(0);
    // Only one group: nothing to choose.
    await expect(page.getByLabel("Group", { exact: true })).toHaveCount(0);
});

test("someone who leads no group cannot open Take attendance, nor sees it in the menu", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin");
    await expect(
        page.getByRole("link", { name: "Take attendance" }),
    ).toHaveCount(0);
    await page.goto("/admin/attendance");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});

test("the Secretary records the Sunday head count and newcomers; newcomers are listed and erased (US2)", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake E2E Newcomer ${tag}`;
    dropMeeting("sunday", null, lastSunday);
    // Two members marked present by the Hai Chau lead.
    queryLocal(
        `with m as (insert into public.meetings (kind, meeting_date) values ('sunday', '${lastSunday}') returning id),
              r as (insert into public.attendance_rolls (meeting_id, group_id) select id, '${HAI_CHAU}' from m returning id)
         insert into public.attendance_marks (roll_id, person_id)
         select r.id, p from r, unnest(array['bbbbbbbb-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000004']::uuid[]) p returning roll_id`,
    );
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto("/admin/attendance/sunday");
        const groups = page.getByRole("region", { name: "Cell group rolls" });
        await expect(
            groups.locator(`[data-sunday-group="${HAI_CHAU}"]`),
        ).toContainText("Taken");
        await expect(groups).toContainText(
            "Marked present in the cell groups: 2",
        );

        // A head count below the rolls: warned, still saved.
        await hydrated(page, "main form");
        const counts = page.getByRole("form", { name: "Counts" });
        await counts.getByLabel("Everyone present").fill("1");
        await expect(
            counts.getByText("The head count is smaller than the 2 people"),
        ).toBeVisible();
        await expect(
            counts.getByRole("status", { name: "Newcomers without details" }),
        ).toHaveText("0");
        await counts.getByRole("button", { name: "Add one" }).click();
        await counts.getByRole("button", { name: "Save counts" }).click();
        await expect(counts.getByText("Saved.")).toBeVisible();
        expect(
            queryLocal<{ head_count: number; anonymous_newcomers: number }>(
                `select head_count, anonymous_newcomers from public.meetings where kind = 'sunday' and meeting_date = '${lastSunday}'`,
            )[0],
        ).toEqual({ head_count: 1, anonymous_newcomers: 1 });

        // A new newcomer, with consent.
        const form = page.getByRole("form", { name: "Record a newcomer" });
        await form.getByLabel("Full name").fill(name);
        await form.getByLabel("Phone").fill("0900 000 777");
        await form.getByRole("button", { name: "Record newcomer" }).click();
        await expect(
            form.getByText("Tick this box only when they agree"),
        ).toBeVisible();
        await form.getByLabel(/They agree that the church keeps/).check();
        await form.getByRole("button", { name: "Record newcomer" }).click();
        const listed = page.locator("[data-newcomer-visits]");
        await expect(listed).toContainText(name);

        // Someone recorded before is suggested, and their visit added.
        await form.getByLabel("Email").fill("tuan.newcomer@vision-fake.test");
        await form.getByLabel("Email").blur();
        const matches = form.locator("[data-newcomer-matches]");
        await expect(matches).toContainText("Fake Newcomer Tuan");
        await matches
            .getByRole("button", { name: "Same person: add this visit" })
            .click();
        await expect(listed).toContainText("Fake Newcomer Tuan");

        // The leadership reads the list; Personnel cannot erase.
        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto("/admin/newcomers");
        await expect(page.getByRole("cell", { name })).toBeVisible();
        await expect(
            page.getByRole("button", { name: `Erase ${name}` }),
        ).toHaveCount(0);

        // The Secretary erases on request.
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto("/admin/newcomers");
        await page.getByRole("button", { name: `Erase ${name}` }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Erase" })
            .click();
        await expect(page.getByRole("cell", { name })).toHaveCount(0);
    } finally {
        dropMeeting("sunday", null, lastSunday);
        queryLocal(
            `delete from public.newcomers where full_name = '${name}' returning id`,
        );
    }
});

test("the System admin sets the attendance start date", async ({
    page,
    context,
    baseURL,
}) => {
    const before = queryLocal<{ start_date: string }>(
        "select start_date::text from public.attendance_settings",
    )[0].start_date;
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/settings/attendance");
        // A controlled input: typing before hydration would be undone.
        await hydrated(page, "main form");
        await page
            .getByRole("textbox", { name: "Attendance start date" })
            .fill("2027-01-01");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
        expect(
            queryLocal<{ start_date: string }>(
                "select start_date::text from public.attendance_settings",
            )[0].start_date,
        ).toBe("2027-01-01");
    } finally {
        queryLocal(
            `update public.attendance_settings set start_date = '${before}' returning 1`,
        );
    }
});

test("the Secretary opens any cell group's Sunday roll and corrects it (spec v0.9, T014)", async ({
    page,
    context,
    baseURL,
}) => {
    dropMeeting("sunday", null, lastSunday);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto(`/admin/attendance/sunday?date=${lastSunday}`);
        await page
            .getByRole("link", {
                name: "Open the roll of Hai Chau group (fake)",
            })
            .click();
        await expect(page).toHaveURL(
            new RegExp(`kind=sunday&group=${HAI_CHAU}&date=${lastSunday}`),
        );
        await expect(
            page.getByText("you can mark and correct every cell group's roll"),
        ).toBeVisible();
        // Every cell group to choose from; Sunday and their own department, not cell
        // group meetings.
        await expect(
            page.getByLabel("Group", { exact: true }).getByRole("option"),
        ).toContainText(["Hai Chau group (fake)", "Son Tra group (fake)"]);
        const kinds = page.getByRole("navigation", { name: "Kind of meeting" });
        await expect(kinds.getByRole("link")).toHaveText([
            "Sunday service",
            "Department meeting",
        ]);

        const hoa = page.getByRole("button", { name: /Phạm Thị Hoa/ });
        await hoa.click();
        await expect(hoa).toHaveAttribute("aria-pressed", "true");
        await page.goto(`/admin/attendance/sunday?date=${lastSunday}`);
        await expect(
            page.locator(`[data-sunday-group="${HAI_CHAU}"]`),
        ).toContainText("1 present");
    } finally {
        dropMeeting("sunday", null, lastSunday);
    }
});

test("the Secretary corrects a newcomer's details; others cannot (spec v0.9, T015)", async ({
    page,
    context,
    baseURL,
}) => {
    const name = `Fake Edit Newcomer ${tag}`;
    const [{ id }] = queryLocal<{ id: string }>(
        `insert into public.newcomers (full_name, email, consent_on) values ('${name}', 'edit.${tag}@vision-fake.test', current_date) returning id`,
    );
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);
        await page.goto("/admin/newcomers");
        await page.getByRole("link", { name: `Edit ${name}` }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/newcomers/${id}$`));
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Edit newcomer" });
        await form.getByLabel("Email").fill("");
        await form.getByRole("button", { name: "Save" }).click();
        await expect(
            form.getByText("Give a phone number or an email."),
        ).toBeVisible();
        await form.getByLabel("Phone").fill("0900 000 888");
        await form.getByLabel("Note").fill("Prefers a call");
        await form.getByRole("button", { name: "Save" }).click();
        await expect(page).toHaveURL(/\/admin\/newcomers$/);
        await expect(page.getByText("Saved.")).toBeVisible();
        const row = page.locator(`[data-newcomer="${id}"]`);
        await expect(row).toContainText("0900 000 888");
        await expect(row).toContainText("Prefers a call");
        expect(
            queryLocal<{ n: number }>(
                `select count(*)::int as n from audit.log where table_name = 'public.newcomers' and record_id = '${id}' and action = 'update'`,
            )[0].n,
        ).toBe(1);

        await signInAs(context, fakeUsers.staffNoResponsibility, baseURL!);
        await page.goto("/admin/newcomers");
        await expect(
            page.getByRole("link", { name: `Edit ${name}` }),
        ).toHaveCount(0);
        await page.goto(`/admin/newcomers/${id}`);
        await expect(page).toHaveURL(/\/admin\/forbidden$/);
    } finally {
        queryLocal(
            `delete from public.newcomers where id = '${id}' returning id`,
        );
    }
});
