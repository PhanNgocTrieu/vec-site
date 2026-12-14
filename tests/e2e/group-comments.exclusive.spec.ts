import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// 004 T025: group comments (spec US12, plan D21). Exclusive: it adds comments and links
// the fake Treasurer account to a person record. Both are put back afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: the fake Leader leads Hai Chau, whose deputy is Hoàng Gia Huy (…11). Media Team
// reports to Nguyễn Văn An (deacon@); Worship Team to someone else.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const HUY = "bbbbbbbb-0000-4000-8000-000000000011";
const groupId = (name: string) =>
    queryLocal<{ id: string }>(
        `select id from public.groups where kind = 'ministry' and name_en = '${name}'`,
    )[0].id;

function removeCommentsSince(since: string) {
    queryLocal(
        `delete from public.group_comments where created_at >= '${since}' returning id`,
    );
}

test("a lead comments on their group and edits their own comment only", async ({
    page,
    context,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    try {
        await signInAs(context, fakeUsers.leader, baseURL!);
        await page.goto(`/admin/my-groups/${HAI_CHAU}`);
        const comments = page.getByRole("region", { name: "Comments" });
        await expect(comments.locator("[data-comment]")).toHaveCount(2);
        // The Core Team Leader's comment has no edit button; the lead's own has one.
        await expect(
            comments.getByRole("button", { name: /^Edit / }),
        ).toHaveCount(1);

        await comments.getByRole("button", { name: "Post comment" }).click();
        await expect(comments.getByRole("alert")).toHaveText(
            "Write something first.",
        );
        await comments
            .getByRole("textbox", { name: "Write a comment" })
            .fill("Fake: meeting moved to Saturday.");
        await comments.getByRole("button", { name: "Post comment" }).click();
        const mine = comments
            .locator("[data-comment]")
            .filter({ hasText: "Fake: meeting moved to Saturday." });
        await expect(mine).toContainText("Fake Leader (you)");
        await expect(
            comments.getByRole("textbox", { name: "Write a comment" }),
        ).toHaveValue("");

        // Oldest first: the new comment is the last one. While edited, its text is in a
        // text box, so find it by position rather than by text.
        const last = comments.locator("[data-comment]").last();
        await last.getByRole("button", { name: /^Edit your comment/ }).click();
        await last
            .getByRole("textbox", { name: "Your comment" })
            .fill("Fake: meeting moved to Sunday.");
        await last.getByRole("button", { name: "Save" }).click();
        const edited = comments
            .locator("[data-comment]")
            .filter({ hasText: "Fake: meeting moved to Sunday." });
        await expect(edited).toContainText("edited");

        // The same thread on the group page.
        await page.goto(`/admin/groups/${HAI_CHAU}`);
        await expect(
            page
                .getByRole("region", { name: "Comments" })
                .locator("[data-comment]"),
        ).toHaveCount(3);

        // The audit log records the comment and its edit, never the text.
        const [audit] = queryLocal<{ rows: number; text: number }>(
            `select count(*)::int as rows,
                    count(*) filter (where old_data ? 'body' or new_data ? 'body')::int as text
             from audit.log where table_name = 'public.group_comments'
               and actor_id = '${fakeUsers.leader.id}' and occurred_at >= '${now}'`,
        );
        expect(audit).toEqual({ rows: 2, text: 0 });
    } finally {
        removeCommentsSince(now);
    }
});

test("a deputy comments on their group", async ({ page, context, baseURL }) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    // The fake Treasurer (Vietnamese) is linked to the deputy for this test.
    queryLocal(
        `update public.people set profile_id = '${fakeUsers.treasurer.id}' where id = '${HUY}' returning id`,
    );
    try {
        await signInAs(context, fakeUsers.treasurer, baseURL!);
        await page.goto(`/admin/my-groups/${HAI_CHAU}`);
        // Typing before hydration is lost (the form then says the comment is empty).
        await hydrated(page, "main form");
        const comments = page.getByRole("region", { name: "Bình luận" });
        await comments
            .getByRole("textbox", { name: "Viết bình luận" })
            .fill("Giả: Phó nhóm sẽ chuẩn bị bài hát.");
        await comments.getByRole("button", { name: "Gửi bình luận" }).click();
        await expect(
            comments
                .locator("[data-comment]")
                .filter({ hasText: "Giả: Phó nhóm sẽ chuẩn bị bài hát." }),
        ).toContainText("(bạn)");
    } finally {
        queryLocal(
            `update public.people set profile_id = null where id = '${HUY}' returning id`,
        );
        removeCommentsSince(now);
    }
});

test("Core Team comments on the ministries reporting to them; Secretary and System admin on every group", async ({
    browser,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    const media = groupId("Media Team");
    const worship = groupId("Worship Team");
    try {
        const deacon = await browser.newContext();
        const page = await deacon.newPage();
        await signInAs(deacon, fakeUsers.deacon, baseURL!);
        await page.goto(`/admin/groups/${media}`);
        const comments = page.getByRole("region", { name: "Bình luận" });
        await comments
            .getByRole("textbox", { name: "Viết bình luận" })
            .fill("Giả: cần thêm người trực máy chiếu.");
        await comments.getByRole("button", { name: "Gửi bình luận" }).click();
        await expect(comments.locator("[data-comment]")).toHaveCount(2);

        for (const id of [worship, HAI_CHAU]) {
            await page.goto(`/admin/groups/${id}`);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await expect(
                page.getByRole("region", { name: "Bình luận" }),
            ).toHaveCount(0);
        }
        await deacon.close();

        // The Secretary and the System admin (v1.4, T029) read and write every thread.
        for (const key of ["secretary", "sysadmin"] as const) {
            const context = await browser.newContext();
            const p = await context.newPage();
            await signInAs(context, fakeUsers[key], baseURL!);
            await p.goto(`/admin/groups/${media}`);
            const thread = p.getByRole("region", { name: "Comments" });
            await expect(
                thread.locator("[data-comment]").first(),
            ).toBeVisible();
            const text = `Fake: note from the ${key}.`;
            await thread
                .getByRole("textbox", { name: "Write a comment" })
                .fill(text);
            await thread.getByRole("button", { name: "Post comment" }).click();
            await expect(
                thread.locator("[data-comment]").filter({ hasText: text }),
            ).toContainText("(you)");
            await context.close();
        }
    } finally {
        removeCommentsSince(now);
    }
});
