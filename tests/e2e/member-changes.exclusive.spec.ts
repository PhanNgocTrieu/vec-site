import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";
import { openMenuSection } from "./helpers/admin-menu";

// 004 T024: member change requests (spec US11, plan D20; since T034, plan D31: deputies
// send too, the Core Team approves for the groups they supervise). Exclusive: it changes
// John Smith's and Emily's records, adds requests and links the fake Treasurer account to
// a person record.
// Everything is put back; the seeded request for Phạm Thị Hoa is left pending.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

// Seed: the fake Leader leads Hai Chau; John Smith (…07) is a member, with no other name;
// Hoàng Gia Huy (…11) is its deputy; Mary Smith (…08) is in Son Tra.
const HAI_CHAU = "dddddddd-0000-4000-8000-000000000001";
const JOHN = "bbbbbbbb-0000-4000-8000-000000000007";
const HUY = "bbbbbbbb-0000-4000-8000-000000000011";
const MARY = "bbbbbbbb-0000-4000-8000-000000000008";
// Emily Fake (…14): in Media, which reports to the Deacon; no phone in the seed.
const EMILY = "bbbbbbbb-0000-4000-8000-000000000014";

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
        const menu = review.locator("aside nav");
        // A folded section still shows the waiting count on its heading (010 US7).
        await expect(
            menu.getByRole("button", { name: /^Church/ }),
        ).toContainText(`${waiting}`);
        await openMenuSection(menu, "Church");
        const entry = menu.getByRole("link", { name: /^Change requests/ });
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
            "This was changed after the request was sent. Check the current values before approving.",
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

test("a deputy suggests a change and the Core Team member who supervises approves; the Secretary does not review", async ({
    browser,
    baseURL,
}) => {
    const [{ now }] = queryLocal<{ now: string }>("select now()::text as now");
    // The lead: not for someone outside the group.
    const lead = await browser.newContext();
    const page = await lead.newPage();
    await signInAs(lead, fakeUsers.leader, baseURL!);
    await page.goto(`/admin/my-groups/${HAI_CHAU}/members/${MARY}`);
    await expect(
        page.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeVisible();
    await lead.close();

    // A deputy (the fake Treasurer linked to Huy for this test; Vietnamese) suggests a
    // change for Emily, who joins Hai Chau for this test and is in Media, which reports
    // to the Deacon (plan D31).
    queryLocal(
        `update public.people set profile_id = '${fakeUsers.treasurer.id}' where id = '${HUY}' returning id`,
    );
    queryLocal(
        `insert into public.group_members (group_id, person_id, role, started_on) values ('${HAI_CHAU}', '${EMILY}', 'member', '2026-12-01') returning id`,
    );
    const deputy = await browser.newContext();
    const deacon = await browser.newContext();
    try {
        const other = await deputy.newPage();
        await signInAs(deputy, fakeUsers.treasurer, baseURL!);
        await other.goto(`/admin/my-groups/${HAI_CHAU}`);
        await other
            .getByRole("link", { name: "Đề nghị sửa thông tin của Emily Fake" })
            .click();
        await other
            .getByRole("textbox", { name: "Điện thoại" })
            .fill("0900 555 014");
        await other.getByRole("button", { name: "Gửi để duyệt" }).click();
        await expect(other).toHaveURL(/\?done=sent$/);

        // The Deacon (Vietnamese) reviews it; the request about Hoa (in a cell group,
        // supervised by the Core Team Leader) is not theirs.
        const review = await deacon.newPage();
        await signInAs(deacon, fakeUsers.deacon, baseURL!);
        await review.goto("/admin/member-changes");
        await expect(
            review.getByRole("heading", { name: "Phạm Thị Hoa" }),
        ).toHaveCount(0);
        const request = review.getByRole("listitem").filter({
            has: review.getByRole("heading", { name: "Emily Fake" }),
        });
        await request
            .getByRole("button", { name: "Duyệt thay đổi cho Emily Fake" })
            .click();
        await review
            .getByRole("alertdialog")
            .getByRole("button", { name: "Duyệt" })
            .click();
        await expect(review.locator("main").getByRole("status")).toBeVisible();
        expect(
            queryLocal<{ phone: string }>(
                `select phone from public.people where id = '${EMILY}'`,
            )[0].phone,
        ).toBe("0900 555 014");
    } finally {
        queryLocal(
            `delete from public.member_change_requests where person_id = '${EMILY}' and created_at >= '${now}' returning id`,
        );
        queryLocal(
            `update public.people set phone = null where id = '${EMILY}' returning id`,
        );
        queryLocal(
            `delete from public.group_members where group_id = '${HAI_CHAU}' and person_id = '${EMILY}' returning id`,
        );
        queryLocal(
            `update public.people set profile_id = null where id = '${HUY}' returning id`,
        );
        await deputy.close();
        await deacon.close();
    }

    // The Secretary adds people but reviews nothing.
    const context = await browser.newContext();
    const p = await context.newPage();
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await p.goto("/admin/member-changes");
    await expect(p).toHaveURL(/\/admin\/forbidden$/);
    await context.close();
});
