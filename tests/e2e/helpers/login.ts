import { expect, type Page } from "@playwright/test";
import { clearMailbox, extractOtp, waitForEmail } from "./mailpit";

/** The answer the login page gives for any email (invited or not). */
export const SAME_MESSAGE =
    /has been invited, a 6-digit sign-in code is on its way/;

/**
 * Asks for a code on the (English) login page; returns the email that came to Mailpit
 * and the code in it.
 */
export async function requestCodeEmail(page: Page, email: string) {
    await clearMailbox(email);
    const since = new Date();
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send sign-in code" }).click();
    await expect(page.getByRole("status")).toHaveText(SAME_MESSAGE);
    const message = await waitForEmail(email, { since });
    return { message, code: extractOtp(message.Text) };
}

/** Asks for a code on the login page and returns it. */
export async function requestCode(page: Page, email: string): Promise<string> {
    return (await requestCodeEmail(page, email)).code;
}

export async function enterCode(page: Page, code: string) {
    await page.getByLabel("Sign-in code").fill(code);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** The real sign-in flow, by emailed code. */
export async function signInWithCode(page: Page, email: string) {
    const code = await requestCode(page, email);
    await enterCode(page, code);
    return code;
}
