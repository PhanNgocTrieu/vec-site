import { expect, type Locator } from "@playwright/test";

/**
 * Opens a folded section of the admin menu (010 US7) inside `menu` (the sidebar or the
 * drawer). Tries again until the click lands after hydration. The heading may end with
 * a waiting count, so its name is matched from the start.
 */
export async function openMenuSection(menu: Locator, name: string) {
    const heading = menu.getByRole("button", {
        name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
    });
    await expect(async () => {
        if ((await heading.getAttribute("aria-expanded")) !== "true")
            await heading.click();
        await expect(heading).toHaveAttribute("aria-expanded", "true", {
            timeout: 1_000,
        });
    }).toPass();
}
