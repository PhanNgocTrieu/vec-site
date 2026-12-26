import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// The org chart on the Leader team page: positions, departments and cell groups, no names.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("the chart shows positions without names, and a group in its overseer's colour", async ({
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
        const core = page.getByRole("region", {
            name: "Core Team",
            exact: true,
        });
        await core
            .getByRole("button", { name: "Add a person: Core Team" })
            .click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("combobox", { name: "Person" }).fill(name);
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toHaveCount(0);
        const row = core.locator("[data-org-person]").filter({ hasText: name });
        await expect(row).toContainText(/Core Team [A-Z]/);

        const chart = page.locator("[data-org-chart]");
        for (const text of [
            "Senior Pastor",
            "Assistant Pastor",
            "Co-worker Pastor",
            "Core Team Leader",
            "Core Team A",
            "The Assembly",
            "System Admin",
        ])
            await expect(chart).toContainText(text);
        await expect(chart).not.toContainText(name);
        await expect(chart).not.toContainText("Fake Senior Pastor");

        const box = chart.locator("[data-org-box]").filter({ hasText: group });
        await expect(box).toHaveAttribute("data-color", "purple");
        const overseer = page.getByLabel(`Overseen by: ${group}`);
        const value = await overseer
            .locator("option", { hasText: name })
            .getAttribute("value");
        await overseer.selectOption(value!);
        await expect(box).not.toHaveAttribute("data-color", "purple");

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
                [...document.querySelectorAll("[data-org-chart] .flex-wrap")]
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
        const list = page.getByRole("region", { name: "Ban Thờ Phượng" });
        await list.getByRole("button", { name: /^Thêm người/ }).click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("combobox", { name: "Người" }).fill(name);
        await dialog.getByRole("button", { name: "Lưu" }).click();
        await expect(list).toContainText(name);
        // Leaders of a department are marked and first; there may be several.
        const mine = list
            .locator("[data-org-person]")
            .filter({ hasText: name });
        await mine
            .getByRole("button", { name: `Đặt làm trưởng: ${name}` })
            .click();
        await expect(mine).toHaveAttribute("data-leader", "true");
        await expect(mine).toContainText("Trưởng");
        await mine.getByRole("button", { name: `Bỏ trưởng: ${name}` }).click();
        await expect(mine).not.toHaveAttribute("data-leader", "true");
        await expect(
            page.getByRole("button", { name: /^Đưa (lên|xuống)/ }),
        ).toHaveCount(0);
        await expect(page.getByLabel(/^Người phụ trách/)).toHaveCount(0);
    } finally {
        queryLocal(
            `delete from public.leader_assignments where person_other = '${name}' returning id`,
        );
    }
});
