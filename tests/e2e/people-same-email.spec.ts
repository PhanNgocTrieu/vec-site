import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Members sharing an email are pointed out to whoever edits members (spec decision 72).
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("two members with one email are pointed out until one changes", async ({
    page,
    context,
    baseURL,
}) => {
    const tag = Math.random().toString(36).slice(2, 8);
    const email = `same-${tag}@vision-fake.test`;
    const one = `Fake Twin One ${tag}`;
    const two = `Fake Twin Two ${tag}`;
    const [first, second] = queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith, email) values ('${one}', 'believer', '${email}'), ('${two}', 'believer', '${email.toUpperCase()}') returning id`,
    ).map((p) => p.id);
    const warning = page.getByRole("region", {
        name: "Some members share an email.",
    });
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto("/admin/people");
        const entry = warning.getByRole("listitem").filter({ hasText: tag });
        await expect(entry).toHaveCount(1);
        await expect(entry.getByRole("link", { name: two })).toBeVisible();
        await entry.getByRole("link", { name: one }).click();
        // The profile names the other one.
        await expect(page).toHaveURL(new RegExp(`/admin/people/${first}$`));
        await expect(warning.getByRole("link", { name: two })).toBeVisible();
        await expect(warning.getByRole("link", { name: one })).toHaveCount(0);

        queryLocal(
            `update public.people set email = 'other-${tag}@vision-fake.test' where id = '${second}' returning id`,
        );
        await page.reload();
        await expect(page.getByRole("heading", { name: one })).toBeVisible();
        await expect(warning).toHaveCount(0);
        queryLocal(
            `update public.people set email = '${email}' where id = '${second}' returning id`,
        );

        // Staff only read: no warning.
        await context.clearCookies();
        await signInAs(context, fakeUsers.leader, baseURL!);
        for (const path of ["/admin/people", `/admin/people/${first}`]) {
            await page.goto(path);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await expect(warning).toHaveCount(0);
        }
    } finally {
        queryLocal(
            `delete from public.people where id in ('${first}', '${second}') returning id`,
        );
    }
});
