import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T024: member change requests (spec US11, plan D20). Exclusive: it changes John
// Smith's record, adds requests and links the fake Treasurer account to a person record.
// Everything is put back; the seeded request for Phạm Thị Hoa is left pending.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: the fake Leader leads Hai Chau; John Smith (…07) is a member, with no other name;
// Hoàng Gia Huy (…11) is its deputy; Mary Smith (…08) is in Son Tra.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const JOHN = "bbbbbbbb-0000-4000-8000-000000000007";
const HUY = "bbbbbbbb-0000-4000-8000-000000000011";
const MARY = "bbbbbbbb-0000-4000-8000-000000000008";

const john = () =>
    queryLocal<{ other_name: string | null; phone: string | null }>(
        `select other_name, phone from public.people where id = '${JOHN}'`,
    )[0];
const pendingCount = () =>
    queryLocal<{ n: number }>(
        "select count(*)::int as n from public.member_change_requests where status = 'pending'",
    )[0].n;

/** Puts John back as seeded and removes the requests made since `since`. */
function restore(since: string) {
    queryLocal(
        `delete from public.member_change_requests where person_id = '${JOHN}' and created_at >= '${since}' returning id`,
    );
    queryLocal(
        `update public.people set other_name = null, phone = null where id = '${JOHN}' returning id`,
    );
}

async function suggestForJohn(page: Page, fill: (page: Page) => Promise<void>) {
    await page.goto(`/admin/my-groups/${HAI_CHAU}`);
    await page
        .getByRole("link", { name: "Suggest changes to John Smith" })
        .click();
    await expect(
        page.getByRole("heading", { name: "Suggest changes for John Smith" }),
    ).toBeVisible();
    await fill(page);
    await page.getByRole("button", { name: "Send for approval" }).click();
    await expect(page).toHaveURL(/\?done=sent$/);
    await expect(page.locator("main").getByRole("status")).toHaveText(
        "Sent for approval. The record changes once it is approved.",
    );
}

test("a lead suggests a change; the record changes only when a Core Team Leader approves", async ({
    browser,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    const lead = await browser.newContext();
    const reviewer = await browser.newContext();
    try {
        const page = await lead.newPage();
        await signInAs(lead, fakeUsers.leader, baseURL!);
        await suggestForJohn(page, (p) =>
            p.getByRole("textbox", { name: "Other name" }).fill("Johnny"),
        );
        expect(john().other_name).toBeNull();

        // Sending again without a change is refused; the form says one is waiting.
        await page.goto(`/admin/my-groups/${HAI_CHAU}/members/${JOHN}`);
        await expect(
            page.getByText(
                "You already sent a request for this person that is waiting for approval.",
            ),
        ).toBeVisible();
        await page.getByRole("button", { name: "Send for approval" }).click();
        await expect(page.locator("main").getByRole("alert")).toHaveText(
            "Nothing has changed. Edit a field before sending.",
        );

        await page.goto("/admin/my-groups");
        const mine = page
            .locator("[data-my-request]")
            .filter({ hasText: "John Smith" });
        await expect(mine).toContainText("Waiting for approval");
        await expect(mine).toContainText("Changes: Other name");

        // The reviewer: menu count, the request, approve.
        const review = await reviewer.newPage();
        await signInAs(reviewer, fakeUsers.coreLeader, baseURL!);
        await review.goto("/admin");
        const waiting = pendingCount();
        const entry = review
            .locator("aside nav")
            .getByRole("link", { name: /^Change requests/ });
        await expect(entry).toContainText(`${waiting} waiting`);
        await entry.click();
        await expect(review).toHaveURL(/\/admin\/member-changes$/);
        const request = review.getByRole("listitem").filter({
            has: review.getByRole("heading", { name: "John Smith" }),
        });
        const row = request.locator('[data-field="otherName"]');
        await expect(row.getByRole("cell")).toHaveText(["(empty)", "Johnny"]);
        await expect(request.locator("[data-stale]")).toHaveCount(0);
        await request
            .getByRole("button", { name: "Approve the changes for John Smith" })
            .click();
        await review
            .getByRole("alertdialog")
            .getByRole("button", { name: "Approve" })
            .click();
        await expect(review.locator("main").getByRole("status")).toHaveText(
            "Approved. The record is updated.",
        );
        await expect(
            review.getByRole("heading", { name: "John Smith" }),
        ).toHaveCount(0);
        await expect(entry).toContainText(`${waiting - 1} waiting`);
        expect(john().other_name).toBe("Johnny");

        // The audit log names the lead on the request and the reviewer on the record.
        const [audit] = queryLocal<{ lead: boolean; reviewer: boolean }>(
            `select
                exists (select 1 from audit.log where table_name = 'public.member_change_requests' and action = 'insert' and actor_id = '${fakeUsers.leader.id}' and new_data ->> 'person_id' = '${JOHN}' and occurred_at >= '${now}') as lead,
                exists (select 1 from audit.log where table_name = 'public.people' and action = 'update' and record_id = '${JOHN}' and actor_id = '${fakeUsers.coreLeader.id}' and occurred_at >= '${now}') as reviewer`,
        );
        expect(audit).toEqual({ lead: true, reviewer: true });

        await page.goto("/admin/my-groups");
        await expect(mine.first()).toContainText("Approved");
    } finally {
        restore(now);
        await lead.close();
        await reviewer.close();
    }
});

test("a reviewer sees a record changed since the request, and rejects with a reason", async ({
    browser,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    const lead = await browser.newContext();
    const reviewer = await browser.newContext();
    try {
        const page = await lead.newPage();
        await signInAs(lead, fakeUsers.leader, baseURL!);
        await suggestForJohn(page, (p) =>
            p.getByRole("textbox", { name: "Phone" }).fill("0900 777 777"),
        );
        // Someone edits the record after the request was sent.
        queryLocal(
            `update public.people set other_name = 'J.' where id = '${JOHN}' returning id`,
        );

        const review = await reviewer.newPage();
        await signInAs(reviewer, fakeUsers.coreLeader, baseURL!);
        await review.goto("/admin/member-changes");
        const request = review.getByRole("listitem").filter({
            has: review.getByRole("heading", { name: "John Smith" }),
        });
        await expect(request.locator("[data-stale]")).toHaveText(
            "This record was changed after the request was sent. Check the current values before approving.",
        );
        await expect(
            request.getByRole("columnheader", { name: "Now" }),
        ).toBeVisible();
        await expect(
            request.locator('[data-field="phone"]').getByRole("cell"),
        ).toHaveText(["(empty)", "0900 777 777", "(empty)"]);

        await request
            .getByRole("button", { name: "Reject the changes for John Smith" })
            .click();
        const dialog = review.getByRole("alertdialog");
        await dialog.getByRole("button", { name: "Reject" }).click();
        await expect(dialog.getByRole("alert")).toHaveText("Enter a reason.");
        await dialog.getByLabel("Reason").fill("Please check with him first");
        await dialog.getByRole("button", { name: "Reject" }).click();
        await expect(review.locator("main").getByRole("status")).toHaveText(
            "Rejected. The record is unchanged.",
        );
        expect(john()).toEqual({ other_name: "J.", phone: null });

        await page.goto("/admin/my-groups");
        const mine = page
            .locator("[data-my-request]")
            .filter({ hasText: "John Smith" })
            .first();
        await expect(mine).toContainText("Rejected");
        await expect(mine).toContainText("Reason: Please check with him first");
    } finally {
        restore(now);
        await lead.close();
        await reviewer.close();
    }
});

test("only the lead suggests changes, only for current members; reviewers only review", async ({
    browser,
    baseURL,
}) => {
    // The lead: not for someone outside the group.
    const lead = await browser.newContext();
    const page = await lead.newPage();
    await signInAs(lead, fakeUsers.leader, baseURL!);
    await page.goto(`/admin/my-groups/${HAI_CHAU}/members/${MARY}`);
    await expect(
        page.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeVisible();
    await lead.close();

    // A deputy (the fake Treasurer linked to Huy for this test; Vietnamese): no link, no
    // page.
    queryLocal(
        `update public.people set profile_id = '${fakeUsers.treasurer.id}' where id = '${HUY}' returning id`,
    );
    const deputy = await browser.newContext();
    try {
        const other = await deputy.newPage();
        await signInAs(deputy, fakeUsers.treasurer, baseURL!);
        await other.goto(`/admin/my-groups/${HAI_CHAU}`);
        await expect(other.locator("[data-member]")).toHaveCount(4);
        await expect(
            other.getByRole("link", { name: /^Đề nghị sửa/ }),
        ).toHaveCount(0);
        await other.goto(`/admin/my-groups/${HAI_CHAU}/members/${JOHN}`);
        await expect(
            other.getByRole("heading", {
                level: 1,
                name: "Không tìm thấy trang",
            }),
        ).toBeVisible();
    } finally {
        queryLocal(
            `update public.people set profile_id = null where id = '${HUY}' returning id`,
        );
        await deputy.close();
    }

    // Core Team and the Secretary edit or view records but do not review requests.
    for (const key of ["deacon", "secretary"] as const) {
        const context = await browser.newContext();
        const p = await context.newPage();
        await signInAs(context, fakeUsers[key], baseURL!);
        await p.goto("/admin/member-changes");
        await expect(p, key).toHaveURL(/\/admin\/forbidden$/);
        await context.close();
    }
});
