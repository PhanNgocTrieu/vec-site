import { expect, test, type Page } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// 004 T011: households (spec US3). Exclusive: it adds people and households, which would
// change what parallel tests count. Everything made here is named "Fake T011 …" and
// removed afterwards.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const tag = Math.random().toString(36).slice(2, 8);
const ANH = `Fake T011 Anh ${tag}`;
const EM = `Fake T011 Em ${tag}`;
const FIRST = `Fake T011 First family ${tag}`;
const SECOND = `Fake T011 Second family ${tag}`;

function addPerson(name: string): string {
    return queryLocal<{ id: string }>(
        `insert into public.people (full_name, faith) values ('${name}', 'believer') returning id`,
    )[0].id;
}

async function createHousehold(page: Page, name: string, address: string) {
    // Households have no menu entry: they open from the Members page (004 T030).
    await page.goto("/admin/people");
    await page.getByRole("link", { name: "Households" }).click();
    await expect(page).toHaveURL(/\/admin\/households$/);
    await page.getByRole("link", { name: "Add household" }).click();
    await page.getByLabel("Household name").fill(name);
    await page.getByLabel("Shared address").fill(address);
    await page.getByRole("button", { name: "Create household" }).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

async function addMember(page: Page, name: string, relation: string) {
    const add = page.getByRole("region", { name: "Add a person" });
    await add.getByLabel("Find a person by name").fill(name);
    await add.getByRole("button", { name: "Find" }).click();
    await add.getByRole("button", { name: `Choose ${name}` }).click();
    await add.getByLabel("Relation").selectOption({ label: relation });
    await add.getByRole("button", { name: "Add to household" }).click();
    await expect(
        page.getByRole("region", { name: "People" }).getByRole("link", {
            name,
        }),
    ).toBeVisible();
}

const members = (page: Page) =>
    page.getByRole("region", { name: "People" }).locator("[data-member-name]");

test("create a household, add two people, move one, and an empty household leaves the list", async ({
    page,
    context,
    baseURL,
}) => {
    const anh = addPerson(ANH);
    const em = addPerson(EM);
    try {
        await signInAs(context, fakeUsers.secretary, baseURL!);

        await createHousehold(page, FIRST, "1 Fake T011 Street");
        await addMember(page, ANH, "Head");
        await addMember(page, EM, "Child");
        await expect(members(page)).toHaveText([ANH, EM]);

        // Each profile shows the household and the other person in it.
        await page.goto(`/admin/people/${anh}`);
        const household = page.getByRole("region", { name: "Household" });
        await expect(household).toContainText(`${FIRST} · Head`);
        await expect(
            household.getByRole("list", { name: "Others in the household" }),
        ).toHaveText(`${EM} · Child`);
        // No address of their own: the household's shows.
        await expect(
            page.getByRole("region", { name: "Details" }),
        ).toContainText("1 Fake T011 Street");

        // Moving Em to a second household takes them out of the first.
        await createHousehold(page, SECOND, "2 Fake T011 Street");
        const add = page.getByRole("region", { name: "Add a person" });
        await add.getByLabel("Find a person by name").fill(EM);
        await add.getByRole("button", { name: "Find" }).click();
        await add.getByRole("button", { name: `Choose ${EM}` }).click();
        await expect(add).toContainText(
            `(now in ${FIRST}: they will leave it)`,
        );
        await add.getByRole("button", { name: "Add to household" }).click();
        await expect(members(page)).toHaveText([EM]);

        await page.goto("/admin/households");
        const first = page
            .locator("[data-household]")
            .filter({ hasText: FIRST });
        await expect(first).toContainText(ANH);
        await expect(first).not.toContainText(EM);

        // The last person leaves: the household is archived and hidden from the list.
        await first.getByRole("link", { name: FIRST }).click();
        await page
            .getByRole("button", { name: `Remove ${ANH} from the household` })
            .click();
        await page.getByRole("button", { name: "Remove", exact: true }).click();
        await expect(page.getByText("so it is archived")).toBeVisible();
        await page.goto("/admin/households");
        await expect(page.getByText(FIRST)).toHaveCount(0);
        await expect(page.getByText(SECOND)).toBeVisible();
    } finally {
        queryLocal(
            `delete from public.people where id in ('${anh}', '${em}') returning id`,
        );
        queryLocal(
            `delete from public.households where name in ('${FIRST}', '${SECOND}') returning id`,
        );
    }
});

test("a Deacon sees households without changing them", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/households/cccccccc-0000-4000-8000-000000000001");
    await expect(
        page.getByRole("heading", { name: "Gia đình anh An (giả)" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Gỡ/ })).toHaveCount(0);
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Thêm người" })).toHaveCount(
        0,
    );
    await page.goto("/admin/households/new");
    await expect(page).toHaveURL(/\/admin\/forbidden$/);
});
