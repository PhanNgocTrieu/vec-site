/** Reserved domain for every fake account. `.test` can never be a real domain. */
export const FAKE_EMAIL_DOMAIN = "vision-fake.test";

/** Builds a fake email address, e.g. `fakeEmail("mailpit-helper")`. */
export function fakeEmail(localPart: string): string {
    return `${localPart}@${FAKE_EMAIL_DOMAIN}`;
}
