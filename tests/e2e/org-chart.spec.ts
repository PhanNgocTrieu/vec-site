import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// The org chart (Management): drawn from the leader team, departments and cell groups.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("someone outside the member list shows on the chart and may oversee a group", async ({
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
        const form = page.getByRole("form", { name: "Appointment" });
        await hydrated(page, "main form");
        await form.getByLabel("Person").fill(name);
        await form.getByLabel("Role").selectOption({ label: "Core Team" });
        await form.getByRole("button", { name: "Appoint" }).click();
        await expect(
            page.locator("[data-leader]").filter({ hasText: name }),
        ).toBeVisible();

        await page.goto("/admin/org-chart");
        const chart = page.locator("[data-org-chart]");
        await expect(chart).toContainText(name);
        await expect(chart).toContainText("The Assembly");
        await expect(chart).toContainText("System Admin");
        const box = chart.locator("[data-org-box]").filter({ hasText: group });
        await expect(box).toHaveAttribute("data-color", "purple");

        await page.getByRole("link", { name: "Edit the chart" }).click();
        await expect(page).toHaveURL("/admin/org-chart/edit");
        await hydrated(page, "main select");
        const saved = page.waitForResponse(
            (r) => r.request().method() === "POST" && r.ok(),
        );
        await page
            .getByLabel(`Overseen by: ${group}`)
            .selectOption({ label: name });
        await saved;
        await page.goto("/admin/org-chart");
        await expect(box).not.toHaveAttribute("data-color", "purple");

        const image = await page.request.get("/admin/org-chart/image");
        expect(image.headers()["content-type"]).toBe("image/png");
    } finally {
        queryLocal(
            `delete from public.leader_assignments where person_other = '${name}' returning id`,
        );
        queryLocal(
            `delete from public.groups where name_en = '${group}' returning id`,
        );
    }
});

for (const [who, user] of [
    ["Staff", fakeUsers.staffNoResponsibility],
    ["Core Team", fakeUsers.deacon],
] as const)
    test(`${who} read the chart but do not change it`, async ({
        page,
        context,
        baseURL,
    }) => {
        await signInAs(context, user, baseURL!);
        await page.goto("/admin/org-chart");
        await expect(page.locator("[data-org-chart]")).toBeVisible();
        await expect(
            page.locator('a[href="/admin/org-chart/edit"]'),
        ).toHaveCount(0);
        await page.goto("/admin/org-chart/edit");
        await expect(page).toHaveURL("/admin/forbidden");
    });
