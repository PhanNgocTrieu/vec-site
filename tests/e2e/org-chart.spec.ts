import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// The org chart on the Leader team page (spec decision 87): who holds each position is in
// its box, every ministry in use is in the Staff Team.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("names show in the boxes, and a new ministry shows by itself in its overseer's colour", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const tag = `${testInfo.project.name} ${Date.now()}`;
    const name = `Fake Guest ${tag}`;
    // Its own cell group, so runs side by side do not change each other's.
    const group = `Fake chart group ${tag}`;
    queryLocal(
        `insert into public.groups (kind, name_en) values ('small_group', '${group}') returning id`,
    );
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto("/admin/leaders");
        await hydrated(page, "main button");
        const block = (title: string) =>
            page.getByRole("region", { name: title, exact: true });
        for (const text of [
            "Senior Pastor",
            "Assistant Pastor",
            "Co-worker Pastor",
        ])
            await expect(block("Head Unit")).toContainText(text);
        await expect(block("Core Team")).toContainText("Core Team Leader");
        for (const text of ["The Assembly", "System Admin"])
            await expect(page.locator("[data-org-chart]")).toContainText(text);

        // The new group is there with nobody in it; "+" adds a name under it.
        const box = block("Staff Team").getByRole("group", { name: group });
        await expect(box).toContainText("Cell group");
        await expect(box).toContainText("No one yet.");
        await expect(box).toHaveAttribute("data-color", "purple");
        await box
            .getByRole("button", { name: `Add a person: ${group}` })
            .click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("combobox", { name: "Person" }).fill(name);
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toHaveCount(0);
        await expect(box.locator("[data-org-person]")).toHaveText([name]);

        await box
            .getByRole("button", { name: `Overseen by: ${group}` })
            .click();
        const overseer = dialog.getByLabel("Overseen by", { exact: true });
        const value = await overseer
            .locator("option")
            .nth(1)
            .getAttribute("value");
        await overseer.selectOption(value!);
        await expect(dialog).toHaveCount(0);
        await expect(box).not.toHaveAttribute("data-color", "purple");
        await expect(box).toContainText("Overseen by: ");

        const image = await page.request.get("/admin/leaders/image");
        expect(image.headers()["content-type"]).toBe("image/png");
        // Drawn, not an empty file.
        expect((await image.body()).length).toBeGreaterThan(10_000);
    } finally {
        queryLocal(
            `delete from public.leader_assignments where person_other = '${name}' returning id`,
        );
        queryLocal(
            `delete from public.groups where name_en = '${group}' returning id`,
        );
    }
});

test("the boxes stay in centred rows as a block grows", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "wide screens");
    const tag = `Fake row ${Date.now()}`;
    queryLocal(
        `insert into public.groups (kind, name_en)
         select 'ministry', '${tag} ' || n from generate_series(1, 7) n returning id`,
    );
    try {
        await signInAs(context, fakeUsers.pastoral, baseURL!);
        await page.goto("/admin/leaders");
        await expect(
            page.locator("[data-org-box]").filter({ hasText: tag }),
        ).toHaveCount(7);
        const off = await page
            .locator("[data-org-box]")
            .first()
            .evaluate(() =>
                [
                    ...document.querySelectorAll(
                        "[data-org-chart] [data-org-row]",
                    ),
                ]
                    .map((row) => {
                        const r = row.getBoundingClientRect();
                        const boxes = [...row.children].map((b) =>
                            b.getBoundingClientRect(),
                        );
                        const left = Math.min(...boxes.map((b) => b.left));
                        const right = Math.max(...boxes.map((b) => b.right));
                        const oneLine = boxes.every(
                            (b) => Math.abs(b.top - boxes[0].top) < 1,
                        );
                        return {
                            off: Math.abs(left - r.left - (r.right - right)),
                            oneLine,
                        };
                    })
                    .filter((r) => r.off > 2 || !r.oneLine),
            );
        expect(off).toEqual([]);
    } finally {
        queryLocal(
            `delete from public.groups where name_en like '${tag}%' returning id`,
        );
    }
});

test("Core Team changes the people, not their order or who oversees", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const name = `Fake Helper ${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.deacon, baseURL!);
    try {
        await page.goto("/admin/leaders");
        await hydrated(page, "main button");
        const box = page.getByRole("group", { name: "Ban Thờ Phượng" });
        await box.getByRole("button", { name: /^Thêm người/ }).click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("combobox", { name: "Người" }).fill(name);
        await dialog.getByRole("button", { name: "Lưu" }).click();
        const mine = box.locator("[data-org-person]").filter({ hasText: name });
        await expect(mine).toBeVisible();
        // Leaders of a ministry are starred and first; there may be several.
        for (const leads of [true, false]) {
            await mine.getByRole("button", { name: `Sửa: ${name}` }).click();
            await expect(
                dialog.getByRole("button", { name: /^Đưa (lên|xuống)/ }),
            ).toHaveCount(0);
            await dialog
                .getByLabel("Là trưởng của Ban Thờ Phượng")
                .setChecked(leads);
            await dialog.getByRole("button", { name: "Lưu" }).click();
            await expect(dialog).toHaveCount(0);
            await expect(mine.getByRole("img", { name: "Trưởng" })).toHaveCount(
                leads ? 1 : 0,
            );
        }
        await expect(
            page.getByRole("button", { name: /^Người phụ trách/ }),
        ).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.leader_assignments where person_other = '${name}' returning id`,
        );
    }
});
