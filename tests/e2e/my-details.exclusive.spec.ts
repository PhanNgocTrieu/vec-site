import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T033: Personal information (spec US14, plan D29). Everyone edits the basic details
// of their own record at once, without a change request. Exclusive: it changes the
// phone of the seeded leader record (Lê Hoàng Long), put back afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const LONG = "bbbbbbbb-0000-4000-8000-000000000003";
const SEEDED_PHONE = "0900 000 003";
const NEW_PHONE = "0911 222 333";

test("a group lead changes their own phone: the record changes at once, no request is sent", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    try {
        await page.goto("/admin/account");
        await expect(
            page.getByRole("heading", { name: "Personal information" }),
        ).toBeVisible();
        const details = page.getByRole("region", { name: "My details" });
        // Only the basic details: faith, activity and household are not here.
        await expect(details.getByLabel("Faith")).toHaveCount(0);
        await expect(details.getByLabel("Phone")).toHaveValue(SEEDED_PHONE);

        await details.getByLabel("Phone").fill("12");
        await details.getByRole("button", { name: "Save my details" }).click();
        await expect(
            details.getByText("Enter a phone number with at least 8 digits."),
        ).toBeVisible();

        await details.getByLabel("Phone").fill(NEW_PHONE);
        await details.getByRole("button", { name: "Save my details" }).click();
        await expect(details.getByRole("status")).toHaveText("Saved.");

        const [row] = queryLocal<{ phone: string; pending: number }>(
            `select p.phone, (select count(*)::int from public.member_change_requests r
                              where r.person_id = p.id and r.status = 'pending') as pending
             from public.people p where p.id = '${LONG}'`,
        );
        expect(row.phone).toBe(NEW_PHONE);
        expect(row.pending).toBe(0);
        const [audit] = queryLocal<{ n: number }>(
            `select count(*)::int as n from audit.log
             where table_name = 'public.people' and record_id = '${LONG}'
               and action = 'update' and actor_id = '${fakeUsers.leader.id}'`,
        );
        expect(audit.n).toBeGreaterThan(0);

        // Saving again from the same page works: the form keeps the new version.
        await details.getByLabel("Address").fill("2 Đường Giả, Hải Châu");
        await details.getByRole("button", { name: "Save my details" }).click();
        await expect
            .poll(
                () =>
                    queryLocal<{ address: string | null }>(
                        `select address from public.people where id = '${LONG}'`,
                    )[0].address,
            )
            .toBe("2 Đường Giả, Hải Châu");
        await expect(details.getByRole("alert")).toHaveCount(0);
    } finally {
        queryLocal(
            // The seed gives Long no address.
            `update public.people set phone = '${SEEDED_PHONE}', address = null
             where id = '${LONG}' returning id`,
        );
    }
});

test("an account without a person record sees a reminder and no form", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto("/admin/account");
    const details = page.getByRole("region", { name: "My details" });
    await expect(details.locator("[data-not-linked]")).toContainText(
        "Ask the System admin to link it.",
    );
    await expect(details.getByRole("button")).toHaveCount(0);
    // The account settings are still there.
    await expect(
        page
            .getByRole("region", { name: "Account settings" })
            .getByRole("button", { name: "Save" }),
    ).toBeVisible();
});
