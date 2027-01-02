import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { hydrated } from "./helpers/hydration";
import { signInAs } from "./helpers/supabase-session";

// The drop list of names (spec decision 88): ten at most in view, the rest by scrolling or
// typing. Nothing is saved here.
test.skip(!process.env.SUPABASE_SECRET_KEY, "needs Supabase local");

test("the list of names opens on a click, shows ten, scrolls and searches", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.deacon, baseURL!);
    await page.goto("/admin/leaders");
    await page
        .getByRole("button", { name: /^Thêm người: / })
        .first()
        .click();
    const dialog = page.getByRole("dialog");
    const field = dialog.getByRole("combobox", { name: "Người" });
    const list = dialog.getByRole("listbox");
    const options = list.getByRole("option");
    await expect(list).toHaveCount(0);

    await field.click();
    await expect(list).toBeVisible();
    // The fake members; other tests may be adding some meanwhile.
    expect(await options.count()).toBeGreaterThan(10);
    const box = page.locator("[data-name-list]");
    const { inView, scrolls, inScreen } = await box.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
            inView: [...el.querySelectorAll("[role=option]")].filter(
                (o) => o.getBoundingClientRect().bottom <= r.bottom,
            ).length,
            scrolls: el.scrollHeight > el.clientHeight,
            inScreen: r.top >= 0 && r.bottom <= window.innerHeight,
        };
    });
    expect(inView).toBeGreaterThan(3);
    expect(inView).toBeLessThanOrEqual(10);
    expect(scrolls).toBe(true);
    expect(inScreen).toBe(true);

    // The last name is reached with the keyboard, in view.
    await field.press("ArrowUp");
    await expect(options.last()).toBeInViewport();

    // Accents are optional; Escape closes the list, not the popup.
    await field.fill("tran bich");
    await expect(options.filter({ hasText: "Trần Thị Bích" })).toBeVisible();
    await field.press("Escape");
    await expect(list).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await field.press("ArrowDown");
    await expect(list).toBeVisible();
    await field.fill("trần thị bích");
    await field.press("ArrowDown");
    await field.press("Enter");
    await expect(field).toHaveValue("Trần Thị Bích");
    await expect(list).toHaveCount(0);

    // A name outside the list stays as typed.
    await field.fill("Fake Guest Name");
    await expect(list).toHaveCount(0);
    await expect(field).toHaveValue("Fake Guest Name");
    await field.press("Escape");
    await expect(dialog).toHaveCount(0);
});

test("a field that takes only people of the list goes back to the last choice", async ({
    page,
    context,
    baseURL,
}) => {
    await signInAs(context, fakeUsers.sysadmin, baseURL!);
    await page.goto("/admin/plans/new");
    await hydrated(page, "form input[role=combobox]");
    const pic = page.getByRole("combobox", { name: /^PIC/ });
    await pic.fill("tran thi bich");
    await pic.press("Enter");
    await expect(pic).toHaveValue("Trần Thị Bích");
    await pic.fill("Nobody at all");
    await expect(page.getByText("No one found with this name.")).toBeVisible();
    await pic.blur();
    await expect(pic).toHaveValue("Trần Thị Bích");
    // The first row, or an emptied field, means no one.
    await pic.click();
    await page.getByRole("option", { name: "No PIC yet" }).click();
    await expect(pic).toHaveValue("");
});
