import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { queryLocal } from "./helpers/db";
import { hydrated } from "./helpers/hydration";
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
        // Leader team: a role without a block has its people under "Others".
        await page.goto("/admin/leaders");
        const others = page.getByRole("region", { name: "Others" });
        await hydrated(page, "main button");
        await others
            .getByRole("button", { name: "Add a person: Others" })
            .click();
        const dialog = page.getByRole("dialog");
        await dialog
            .getByRole("combobox", { name: "Person" })
            .fill("Nguyễn Minh Khang");
        const roles = dialog.getByLabel("Role");
        // One role: nothing to choose (the other project may have added its own).
        if (await roles.count()) await roles.selectOption({ label: role });
        await dialog.getByLabel("Title (optional)").fill("Fake helper");
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toHaveCount(0);
        const row = page.locator("[data-org-person]").filter({ hasText: role });
        await expect(row).toContainText("Nguyễn Minh Khang");
        await expect(row).toContainText("Fake helper");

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
        await row
            .getByRole("link", { name: "Edit: Nguyễn Minh Khang" })
            .click();
        await page.getByLabel("Title").fill("Fake helper, renamed");
        await page
            .getByLabel("Leads")
            .selectOption({ label: "Media Team · Department" });
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("status")).toHaveText("Saved.");
        // Given a department, they are in its list.
        await page.goto("/admin/leaders");
        const media = page
            .getByRole("region", { name: "Media Team" })
            .locator("[data-org-person]")
            .filter({ hasText: role });
        await expect(media).toContainText("Fake helper, renamed");
        await media
            .getByRole("button", { name: "Edit: Nguyễn Minh Khang" })
            .click();
        await page
            .getByRole("dialog")
            .getByRole("link", { name: "Move to another unit" })
            .click();
        await page.getByRole("button", { name: "Take off" }).click();
        await page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Take off" })
            .click();
        await expect(page).toHaveURL(/\/admin\/leaders(\?done=removed)?$/);
        await expect(row).toHaveCount(0);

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
    await expect(
        page.getByRole("region", { name: "Core Team", exact: true }),
    ).toContainText("Nguyễn Văn An");
    await expect(
        page.getByRole("main").getByRole("button", { name: /Thêm|Sửa|Xóa/ }),
    ).toHaveCount(0);
    await page.goto("/admin/functions/roles");
    // The seven seeded roles (the other project may be adding a fake one meanwhile).
    await expect(
        page.locator("[data-role]:visible").filter({ hasNotText: "Fake role" }),
    ).toHaveCount(7);
    await expect(page.getByRole("link", { name: "Thêm vai trò" })).toHaveCount(
        0,
    );
});
