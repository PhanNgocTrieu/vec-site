import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { readSheet } from "read-excel-file/node";
import { fakeUsers } from "@fake-data/fixtures/users";
import { parseMemberSheet } from "../../scripts/members-excel.mts";
import { signInAs } from "./helpers/supabase-session";

// Export of the members to Excel (spec decision 62): members.manage only, and the file can
// be read again by the member import.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("Core Team exports the members; the import reads the file again", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/people");
    const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link", { name: "Xuất Excel" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(
        /^tin-huu-\d{4}-\d{2}-\d{2}\.xlsx$/,
    );
    const cells = (await readSheet(
        readFileSync(await download.path()),
        "member_list",
    )) as unknown[][];
    expect(cells[0][0]).toBe("Họ và tên");

    const { people, problems, missingColumns } = parseMemberSheet(cells);
    expect(missingColumns).toEqual([]);
    expect(problems).toEqual([]);
    const person = (name: string) =>
        people.find((p) => p.person.full_name === name)?.person;
    expect(person("Nguyễn Văn An")).toMatchObject({
        gender: "male",
        birth_date: "1985-05-17",
        phone: "0900000001",
        email: "an.nguyen@vision-fake.test",
        baptism: "baptized",
        faithful: true,
        marital_status: "married",
        married_on: "2012-05-20",
        village: "Thôn Giả 1",
        province: "Gia Lai",
        joined_on: "2019-03-10",
        former_church: "Hội thánh (giả) Một",
    });
    expect(person("Lê Hoàng Long")).toMatchObject({
        baptism: "not_baptized",
        faithful: false,
        marital_status: "single",
        school: "Trường Cao đẳng Giả",
    });
    // Everyone, also who moved away.
    expect(person("Bùi Thu Trang")).toBeDefined();
});

test("whoever only reads the members cannot export them", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.leader, baseURL!);
    await page.goto("/admin/people");
    await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Export Excel" })).toHaveCount(
        0,
    );
    const refused = await page.request.get("/admin/people/export");
    expect(refused.status()).toBe(403);
});

test("signed out, the export is refused", async ({ request }) => {
    const res = await request.get("/admin/people/export", { maxRedirects: 0 });
    expect(res.status()).not.toBe(200);
});
