import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Deleting members (spec decision 73): any record, except one linked to an admin account.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const count = (id: string) =>
    queryLocal<{ n: number }>(
        `select count(*)::int as n from public.people where id = '${id}'`,
    )[0].n;

/** "Delete" in the "…" menu of a row of the list. */
async function askDelete(page: Page, name: string) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
}

async function confirm(page: Page, button: "Delete" | "Cancel") {
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: button })
        .click();
}

test("Core Team deletes members from the list and from the profile", async ({
    page,
    context,
    baseURL,
}) => {
    const tag = Math.random().toString(36).slice(2, 8);
    const one = `Fake Gone One ${tag}`;
    const two = `Fake Gone Two ${tag}`;
    const [first, second] = queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${one}', 'believer'), ('${two}', 'believer') returning id`,
    ).map((p) => p.id);
    const done = page
        .getByRole("status")
        .filter({ hasText: "Person deleted." });
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto(`/admin/people?q=${tag}`);
        await askDelete(page, one);
        await confirm(page, "Cancel");
        expect(count(first)).toBe(1);
        // While it is being deleted (held here for a moment), its row fades, no other row.
        let release = () => {};
        const held = new Promise<void>((resolve) => (release = resolve));
        await page.route("**/admin/people*", async (route) => {
            if (route.request().method() === "POST") await held;
            await route.continue();
        });
        const opacity = (name: string) =>
            page
                .locator("tbody > tr, [data-row]")
                .filter({ hasText: name, visible: true })
                .evaluate((el) => Number(getComputedStyle(el).opacity));
        await askDelete(page, one);
        await confirm(page, "Delete");
        await expect.poll(() => opacity(one)).toBeLessThan(0.5);
        await expect.poll(() => opacity(two)).toBe(1);
        release();
        await expect(done).toBeVisible();
        // The same search, without them.
        await expect(page).toHaveURL(new RegExp(`q=${tag}`));
        await expect(page.getByRole("link", { name: one })).toHaveCount(0);
        expect(count(first)).toBe(0);

        await page.getByRole("link", { name: two }).click();
        await expect(
            page.getByRole("heading", { level: 1, name: two }),
        ).toBeVisible();
        await page.getByRole("button", { name: `Delete ${two}` }).click();
        await confirm(page, "Delete");
        await expect(page).toHaveURL(/\/admin\/people(\?done=deleted)?$/);
        await expect(done).toBeVisible();
        expect(count(second)).toBe(0);
    } finally {
        queryLocal(
            `delete from public.people where id in ('${first}', '${second}') returning id`,
        );
    }
});

test("a member with an admin account is kept, with the way out; Staff have no delete button", async ({
    page,
    context,
    baseURL,
}) => {
    const [linked] = queryLocal<{ id: string; full_name: string }>(
        `select p.id, p.full_name from public.people p join public.profiles a on a.id = p.profile_id where a.email = '${fakeUsers.deacon.email}'`,
    );
    await signInAs(context, fakeUsers.pastoral, baseURL!);
    await page.goto(`/admin/people/${linked.id}`);
    await page
        .getByRole("button", { name: `Delete ${linked.full_name}` })
        .click();
    await confirm(page, "Delete");
    await expect(
        page
            .getByRole("alert")
            .filter({ hasText: "linked to an admin account" }),
    ).toBeVisible();
    expect(count(linked.id)).toBe(1);

    await context.clearCookies();
    await signInAs(context, fakeUsers.leader, baseURL!);
    for (const path of ["/admin/people", `/admin/people/${linked.id}`]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(
            page.getByRole("button", { name: /^Actions for/ }),
        ).toHaveCount(0);
        await expect(page.getByRole("button", { name: /^Delete/ })).toHaveCount(
            0,
        );
    }
});
