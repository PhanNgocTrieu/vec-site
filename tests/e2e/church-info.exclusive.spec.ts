import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// Visit Us (spec decision 45): the church details are ONE shared record, so this test runs
// alone (exclusive) and puts the old value back.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("the church details are saved on Visit Us; a bad link is refused", async ({
    page,
    context,
    baseURL,
}) => {
    const before = queryLocal<{ phone: string | null }>(
        "select phone from public.church_info",
    )[0].phone;
    try {
        await signInAs(context, fakeUsers.sysadmin, baseURL!);
        await page.goto("/admin/pages/visit");
        await hydrated(page, "main form");
        const form = page.getByRole("form", { name: "Church details" });
        await form.getByLabel("Phone").fill("111 222 3333");
        await form.getByLabel("Facebook link").fill("javascript:alert(1)");
        await form.getByRole("button", { name: "Save" }).click();
        await expect(form).toContainText(
            "Enter a link that starts with https://.",
        );
        await form.getByLabel("Facebook link").fill("https://example.com/fb");
        await form.getByRole("button", { name: "Save" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
        expect(
            queryLocal<{ phone: string }>(
                "select phone from public.church_info",
            )[0].phone,
        ).toBe("111 222 3333");
    } finally {
        queryLocal(
            `update public.church_info set phone = ${before ? `'${before}'` : "null"} returning id`,
        );
    }
});
