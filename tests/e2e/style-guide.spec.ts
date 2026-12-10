import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { signInAs } from "./helpers/supabase-session";

// 010 T004: the style guide (spec US6, plan D13). System admin only (users.manage); every
// shared component with its states. Vietnamese is checked with check:ui.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

const PATH = "/admin/style-guide";

test("the System admin sees every section of the style guide", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto(PATH);
    await expect(
        page.getByRole("heading", { level: 1, name: "Style guide" }),
    ).toBeVisible();
    for (const name of [
        "Colours",
        "Type",
        "Buttons",
        "Form fields",
        "Status badges and tags",
        "People",
        "Figures",
        "Table",
        "Feedback",
        "Tabs and menus",
    ]) {
        await expect(
            page.getByRole("heading", { level: 2, name, exact: true }),
        ).toBeVisible();
    }
    // A pending button cannot be pressed twice.
    const pending = page.getByRole("button", { name: "Saving…" });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    // Status badges say their status in words, not only in colour.
    await expect(page.getByText("Waiting for approval").first()).toBeVisible();
    // The row menu opens from the keyboard.
    if ((page.viewportSize()?.width ?? 0) >= 768) {
        await page
            .getByRole("button", { name: "Actions for Sample member" })
            .first()
            .press("Enter");
        await expect(
            page.getByRole("menuitem", { name: "Edit" }),
        ).toBeVisible();
    }
});

for (const who of ["deacon", "leader", "secretary"] as const) {
    test(`${who} cannot open the style guide`, async ({
        page,
        context,
        baseURL,
    }) => {
        await signInAs(context, fakeUsers[who], baseURL!);
        await page.goto(PATH);
        await expect(page).toHaveURL(/\/admin\/forbidden/);
    });
}
