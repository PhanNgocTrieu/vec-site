import { expect, test } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { clearMailbox, waitForEmail } from "./helpers/mailpit";

// Sends a sign-in email through Supabase local Auth and reads it back from Mailpit.
// Reading the 6-digit code from the bilingual templates is covered in email-templates.spec.ts.
// Sign-up is disabled, so the user is created first with the local secret key.
const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

test.skip(
    !SECRET_KEY || !PUBLISHABLE_KEY,
    "needs Supabase local keys (see README)",
);

test("reads a sign-in email from Mailpit", async ({ request }, testInfo) => {
    const email = fakeEmail(`mailpit-helper-${testInfo.project.name}`);
    await request.post(`${SUPABASE_URL}/auth/v1/admin/users`, {
        headers: { apikey: SECRET_KEY!, Authorization: `Bearer ${SECRET_KEY}` },
        data: { email, email_confirm: true },
    });
    await clearMailbox(email);
    const since = new Date();

    const otp = await request.post(`${SUPABASE_URL}/auth/v1/otp`, {
        headers: { apikey: PUBLISHABLE_KEY! },
        data: { email, create_user: false },
    });
    expect(otp.ok()).toBe(true);

    const message = await waitForEmail(email, { since });
    expect(message.To[0]?.Address).toBe(email);
    expect(message.Text).toContain("/auth/v1/verify?token=");
});
