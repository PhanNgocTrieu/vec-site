import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { signInAs } from "./helpers/supabase-session";

// Roles (Functions) and the leader team (Management): spec 3.2, 3.5, decision 20.
// Organisation information only; Staff read, Head Unit / Core Team write.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");
// DoneToast drops `?done=` from the URL at once, so it is optional in URL checks.

test("a role is added, a member appointed, edited and taken off; a role in use stays", async ({
    page,
    context,
    baseURL,
}, testInfo) => {
    const role = `Fake role ${testInfo.project.name} ${Date.now()}`;
    await signInAs(context, fakeUsers.pastoral, baseURL!);

    // Functions → Roles: add one.
    await page.goto("/admin/functions/roles");
    await page.getByRole("link", { name: "Add role" }).click();
    await page.getByLabel("Name in English").fill(role);
    await page.getByLabel("Order in the list").fill("900");
    await page.getByRole("button", { name: "Add role" }).click();
    await expect(page).toHaveURL(/\/admin\/functions\/roles(\?done=added)?$/);
    await expect(
        page.locator("[data-role]:visible").filter({ hasText: role }),
    ).toBeVisible();

    try {
        // Management → Leader team: appoint a member to it.
        await page.goto("/admin/leaders");
        const picker = page.getByRole("region", { name: "Appoint a member" });
        await picker.getByLabel("Find a person").fill("Minh Khang");
        await picker.getByRole("button", { name: "Find" }).click();
        await picker.getByRole("button", { name: /Nguyễn Minh Khang/ }).click();
        const form = picker.getByRole("form", { name: "Appointment" });
        await form.getByLabel("Role").selectOption({ label: role });
        await form.getByLabel("Title").fill("Fake helper");
        await form
            .getByLabel("Leads")
            .selectOption({ label: "Media Team · Department" });
        await form.getByRole("button", { name: "Appoint" }).click();
        const section = page.getByRole("region", { name: role });
        await expect(section).toContainText("Nguyễn Minh Khang");
        await expect(section).toContainText("Fake helper · Media Team");

        // A role someone holds cannot be deleted.
        const [{ id: roleId }] = queryLocal<{ id: string }>(
            `select id from public.church_roles where name_en = '${role}'`,
        );
        await page.goto(`/admin/functions/roles/${roleId}`);
        await page.getByRole("button", { name: "Delete" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete" })
            .click();
        await expect(page.getByRole("main").getByRole("alert")).toContainText(
            "cannot be deleted",
        );

        // Edit the appointment, then take them off.
        await page.goto("/admin/leaders");
        await page
            .getByRole("region", { name: role })
            .getByRole("link", {
                name: "Edit the appointment of Nguyễn Minh Khang",
            })
            .click();
        await page.getByLabel("Title").fill("Fake helper, renamed");
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("status")).toHaveText("Saved.");
        await page.getByRole("button", { name: "Take off" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Take off" })
            .click();
        await expect(page).toHaveURL(/\/admin\/leaders(\?done=removed)?$/);
        await expect(page.getByRole("region", { name: role })).toHaveCount(0);

        // Now nobody holds it: deleted.
        await page.goto(`/admin/functions/roles/${roleId}`);
        await page.getByRole("button", { name: "Delete" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete" })
            .click();
        await expect(page).toHaveURL(
            /\/admin\/functions\/roles(\?done=deleted)?$/,
        );
    } finally {
        queryLocal(
            `delete from public.leader_assignments where role_id in
               (select id from public.church_roles where name_en = '${role}') returning id`,
        );
        queryLocal(
            `delete from public.church_roles where name_en = '${role}' returning id`,
        );
    }
});

test("Staff read the leader team and the roles in Vietnamese, without changing them", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.treasurer, baseURL!);
    await page.goto("/admin/leaders");
    await expect(
        page.getByRole("heading", { level: 1, name: "Ban lãnh đạo" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Core Team" })).toContainText(
        "Nguyễn Văn An",
    );
    await expect(
        page.getByRole("region", { name: "Bổ nhiệm tín hữu" }),
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Sửa bổ nhiệm/ })).toHaveCount(
        0,
    );
    await page.goto("/admin/functions/roles");
    // The five seeded roles (the other project may be adding a fake one meanwhile).
    await expect(
        page.locator("[data-role]:visible").filter({ hasNotText: "Fake role" }),
    ).toHaveCount(5);
    await expect(page.getByRole("link", { name: "Thêm vai trò" })).toHaveCount(
        0,
    );
});
