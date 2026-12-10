import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T011: households (spec US3). Since T034 (plan D31) every change to a household is a
// change request: here the Head Unit sends, the Core Team Leader approves. Exclusive: it
// adds people and households, which would change what parallel tests count. Everything
// made here is named "Fake T011 …" and removed afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const ANH = `Fake T011 Anh ${tag}`;
const EM = `Fake T011 Em ${tag}`;
const FIRST = `Fake T011 First family ${tag}`;
const RENAMED = `Fake T011 Renamed family ${tag}`;

function addPerson(name: string): string {
    return queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
    )[0].id;
}

/** The Core Team Leader approves the pending request whose heading is `subject`. */
async function approve(reviewer: BrowserContext, subject: string) {
    const page = await reviewer.newPage();
    await page.goto("/admin/member-changes");
    const request = page.getByRole("listitem").filter({
        has: page.getByRole("heading", { name: subject }),
    });
    await request
        .getByRole("button", { name: `Approve the changes for ${subject}` })
        .click();
    await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Approve" })
        .click();
    await expect(page.locator("main").getByRole("status")).toHaveText(
        "Approved. The record is updated.",
    );
    await page.close();
}

const members = (page: Page) =>
    page.getByRole("region", { name: "People" }).locator("[data-member-name]");

test("a new household, a second person, a new name and an empty household, each approved", async ({
    browser,
    baseURL,
}) => {
    const anh = addPerson(ANH);
    const em = addPerson(EM);
    const sender = await browser.newContext();
    const reviewer = await browser.newContext();
    try {
        await signInAs(sender, fakeUsers.pastoral, baseURL!);
        await signInAs(reviewer, fakeUsers.coreLeader, baseURL!);
        const page = await sender.newPage();

        // A household starts with one person. Households have no menu entry: they open
        // from the Members page (004 T030).
        await page.goto("/admin/people");
        await page.getByRole("link", { name: "Households" }).click();
        await page.getByRole("link", { name: "Suggest a household" }).click();
        const picker = page.getByRole("region", {
            name: "First person in the household",
        });
        await picker.getByLabel("Find a person by name").fill(ANH);
        await picker.getByRole("button", { name: "Find" }).click();
        await picker.getByRole("button", { name: `Choose ${ANH}` }).click();
        await picker.getByLabel("Relation").selectOption({ label: "Head" });
        await picker.getByLabel("Household name").fill(FIRST);
        await picker.getByLabel("Shared address").fill("1 Fake T011 Street");
        await picker.getByRole("button", { name: "Send for approval" }).click();
        await expect(page).toHaveURL(/\/admin\/households(\?done=sent)?$/);
        await expect(
            page.getByText(
                "Sent for approval. The household is created once it is approved.",
            ),
        ).toBeVisible();
        expect(
            queryLocal(
                `select 1 from public.households where name = '${FIRST}'`,
            ),
        ).toHaveLength(0);

        // The reviewer sees the new household in the request.
        const check = await reviewer.newPage();
        await check.goto("/admin/member-changes");
        await expect(
            check
                .getByRole("listitem")
                .filter({ has: check.getByRole("heading", { name: ANH }) })
                .locator('[data-field="newHousehold"]')
                .getByRole("cell"),
        ).toHaveText(["(empty)", `${FIRST}, 1 Fake T011 Street`]);
        await check.close();
        await approve(reviewer, ANH);
        const [{ id: household }] = queryLocal<{ id: string }>(
            `select id from public.households where name = '${FIRST}'`,
        );

        // Adding a second person.
        await page.goto(`/admin/households/${household}`);
        await expect(members(page)).toHaveText([ANH]);
        const add = page.getByRole("region", { name: "Add a person" });
        await add.getByLabel("Find a person by name").fill(EM);
        await add.getByRole("button", { name: "Find" }).click();
        await add.getByRole("button", { name: `Choose ${EM}` }).click();
        await add.getByLabel("Relation").selectOption({ label: "Child" });
        await add.getByRole("button", { name: "Suggest adding" }).click();
        await expect(add.getByRole("status")).toHaveText(
            "Sent for approval. Nothing changes until it is approved.",
        );
        await page.reload();
        await expect(members(page)).toHaveText([ANH]);
        await approve(reviewer, EM);
        await page.reload();
        await expect(members(page)).toHaveText([ANH, EM]);

        // Each profile shows the household and the other person in it.
        await page.goto(`/admin/people/${anh}`);
        const section = page.getByRole("region", { name: "Household" });
        await expect(section).toContainText(`${FIRST} · Head`);
        await expect(
            section.getByRole("list", { name: "Others in the household" }),
        ).toHaveText(`${EM} · Child`);
        // No address of their own: the household's shows.
        await expect(
            page.getByRole("region", { name: "Details" }),
        ).toContainText("1 Fake T011 Street");

        // A new name.
        await page.goto(`/admin/households/${household}`);
        const details = page.getByRole("form", {
            name: "Suggest new household details",
        });
        await details.getByLabel("Household name").fill(RENAMED);
        await details
            .getByRole("button", { name: "Send for approval" })
            .click();
        await expect(details.getByRole("status")).toHaveText(
            "Sent for approval. Nothing changes until it is approved.",
        );
        await approve(reviewer, FIRST);
        await page.reload();
        await expect(
            page.getByRole("heading", { level: 1, name: RENAMED }),
        ).toBeVisible();

        // Both leave: the household is archived and hidden from the list.
        for (const name of [ANH, EM]) {
            await page
                .getByRole("button", {
                    name: `Remove ${name} from the household`,
                })
                .click();
            await page
                .getByRole("alertdialog")
                .getByRole("button", { name: "Send for approval" })
                .click();
            await expect(
                page
                    .locator("[data-member]")
                    .filter({ hasText: name })
                    .getByRole("status"),
            ).toHaveText(
                "Sent for approval. Nothing changes until it is approved.",
            );
            await approve(reviewer, name);
        }
        await page.reload();
        await expect(page.getByText("so it is archived")).toBeVisible();
        await page.goto("/admin/households");
        await expect(page.getByText(RENAMED)).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.people where id in ('${anh}', '${em}') returning id`,
        );
        queryLocal(
            `delete from public.households where name in ('${FIRST}', '${RENAMED}') returning id`,
        );
        await sender.close();
        await reviewer.close();
    }
});

test("the Secretary sees households without changing them", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.secretary, baseURL!);
    await page.goto("/admin/households");
    await expect(
        page.getByRole("link", { name: "Suggest a household" }),
    ).toHaveCount(0);
    await page.goto("/admin/households/cccccccc-0000-4000-8000-000000000001");
    await expect(
        page.getByRole("heading", { name: "Gia đình anh An (giả)" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(
        page.getByRole("region", { name: "Add a person" }),
    ).toHaveCount(0);
    await expect(
        page.getByRole("form", { name: "Suggest new household details" }),
    ).toHaveCount(0);
    await page.goto("/admin/households/new");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});
