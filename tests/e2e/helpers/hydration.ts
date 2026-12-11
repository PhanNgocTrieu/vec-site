import type { Page } from "@playwright/test";

/**
 * Waits until React has hydrated the element: a form field filled before that can be
 * reset when react-hook-form registers it with its default value. React marks each DOM
 * node it owns with a `__reactFiber$…` key once hydrated.
 */
export async function hydrated(page: Page, selector: string) {
    await page.waitForFunction((sel) => {
        const nodes = Array.from(document.querySelectorAll(sel)).filter(
            (n) => (n as HTMLElement).offsetParent !== null,
        );
        return (
            nodes.length > 0 &&
            nodes.every((n) =>
                Object.keys(n).some((k) => k.startsWith("__reactFiber$")),
            )
        );
    }, selector);
}
