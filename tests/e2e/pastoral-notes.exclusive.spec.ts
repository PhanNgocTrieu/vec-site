import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T014: pastoral notes on the profile page (spec US7, plan D10, D25). Exclusive: it
// adds a note, removed afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed (fake-data/seed/06-pastoral-notes.sql): the fake Pastoral Team wrote a note about
// Phạm Thị Hoa (…04).
const HOA = "/admin/people/bbbbbbbb-0000-4000-8000-000000000004";

function removeNotesSince(since: string) {
    queryLocal(
        `delete from public.pastoral_notes where created_at >= '${since}' returning id`,
    );
}

test("a deacon adds a note and edits their own, not someone else's", async ({
    page,
    context,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    try {
        await signInAs(context, fakeUsers.deacon, baseURL!);
        await page.goto(HOA);
        const notes = page.getByRole("region", { name: "Ghi chú thăm viếng" });
        await expect(notes.locator("[data-note]")).toHaveCount(1);
        await expect(notes.locator("[data-note]")).toContainText(
            "Fake Pastoral Team",
        );
        // Someone else's note: no edit button.
        await expect(notes.getByRole("button", { name: /^Sửa/ })).toHaveCount(
            0,
        );

        await notes.getByRole("button", { name: "Lưu ghi chú" }).click();
        await expect(notes.getByRole("alert")).toHaveText(
            "Hãy viết ghi chú trước.",
        );
        await notes
            .getByRole("textbox", { name: "Ngày thăm" })
            .fill("2026-12-05");
        await notes
            .getByRole("textbox", { name: "Ghi chú" })
            .fill("Ghi chú giả: thăm sau buổi nhóm.");
        await notes.getByRole("button", { name: "Lưu ghi chú" }).click();

        // Newest visit first: the new note (5 Dec) is above the seeded one (20 Nov).
        const first = notes.locator("[data-note]").first();
        await expect(notes.locator("[data-note]")).toHaveCount(2);
        await expect(first).toContainText("Ghi chú giả: thăm sau buổi nhóm.");
        await expect(first).toContainText("Fake Deacon (bạn)");
        await expect(
            notes.getByRole("textbox", { name: "Ghi chú" }),
        ).toHaveValue("");

        await first.getByRole("button", { name: /^Sửa ghi chú/ }).click();
        await first
            .getByRole("textbox", { name: "Ghi chú" })
            .fill("Ghi chú giả: thăm và cầu nguyện.");
        await first.getByRole("button", { name: "Lưu ghi chú" }).click();
        await expect(
            notes
                .locator("[data-note]")
                .filter({ hasText: "Ghi chú giả: thăm và cầu nguyện." }),
        ).toContainText("đã sửa");
        await expect(notes.getByRole("button", { name: /^Sửa/ })).toHaveCount(
            1,
        );

        // The audit log keeps the add and the edit, never the text.
        const [audit] = queryLocal<{ rows: number; text: number }>(
            `select count(*)::int as rows,
                    count(*) filter (where old_data ? 'body' or new_data ? 'body')::int as text
             from audit.log
             where table_name = 'public.pastoral_notes'
               and actor_id = '${fakeUsers.deacon.id}' and occurred_at >= '${now}'`,
        );
        expect(audit).toEqual({ rows: 2, text: 0 });

        // A System admin's activity log still shows no pastoral note entries.
        await context.clearCookies();
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/audit-log?table=public.pastoral_notes");
        await expect(page.locator("[data-audit-entry]").first()).toBeVisible();
        await expect(
            page
                .locator("[data-audit-entry]")
                .filter({ hasText: "Pastoral note" }),
        ).toHaveCount(0);
    } finally {
        removeNotesSince(now);
    }
});

for (const user of ["secretary", "sysadmin"] as const) {
    test(`${user} sees no pastoral notes on a profile, not even a count`, async ({
        page,
        context,
        baseURL,
    }) => {
        await signInAs(context, fakeUsers[user], baseURL!);
        await page.goto(HOA);
        await expect(
            page.getByRole("heading", { name: "Phạm Thị Hoa", level: 1 }),
        ).toBeVisible();
        await expect(
            page.getByRole("region", { name: "Pastoral notes" }),
        ).toHaveCount(0);
        // No count, no empty state, no note text. (The words "pastoral notes" alone may
        // appear: the data request section says the export leaves them out.)
        const main = page.locator("main");
        await expect(main).not.toContainText(/\d+\s+pastoral notes?/i);
        await expect(main).not.toContainText(/no pastoral notes about/i);
        await expect(main).not.toContainText("Ghi chú giả: thăm gia đình");
    });
}
