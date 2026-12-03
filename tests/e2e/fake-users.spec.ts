import { expect, test } from "@playwright/test";
import { fakeUsers } from "@fake-data/fixtures/users";
import { clearMailbox, extractOtp, waitForEmail } from "./helpers/mailpit";

// Seeded fake accounts (fake-data/seed) are real Supabase Auth users: they can
// sign in by emailed code like invited users will, except the disabled one.
const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

test.skip(!PUBLISHABLE_KEY, "needs Supabase local");
// Shared accounts: run once, on one project, so emails don't collide.
test.describe.configure({ mode: "serial" });

test("a seeded account signs in with the emailed code", async ({
    request,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "runs once");
    const { email, id } = fakeUsers.counter;
    await clearMailbox(email);
    const since = new Date();

    const otp = await request.post(`${SUPABASE_URL}/auth/v1/otp`, {
        headers: { apikey: PUBLISHABLE_KEY! },
        data: { email, create_user: false },
    });
    expect(otp.ok()).toBe(true);

    const message = await waitForEmail(email, { since });
    expect(message.Subject).toBe("Mã đăng nhập Vision English Church");

    const verify = await request.post(`${SUPABASE_URL}/auth/v1/verify`, {
        headers: { apikey: PUBLISHABLE_KEY! },
        data: { type: "email", email, token: extractOtp(message.Text) },
    });
    expect(verify.ok()).toBe(true);
    expect((await verify.json()).user.id).toBe(id);
});

test("the disabled seeded account cannot sign in", async ({
    request,
}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "runs once");
    const { email } = fakeUsers.disabled;
    await clearMailbox(email);
    const since = new Date();

    // Supabase still emails a code to a banned user; what matters is that the
    // code does not produce a session.
    const otp = await request.post(`${SUPABASE_URL}/auth/v1/otp`, {
        headers: { apikey: PUBLISHABLE_KEY! },
        data: { email, create_user: false },
    });
    expect(otp.ok()).toBe(true);
    const message = await waitForEmail(email, { since });

    const verify = await request.post(`${SUPABASE_URL}/auth/v1/verify`, {
        headers: { apikey: PUBLISHABLE_KEY! },
        data: { type: "email", email, token: extractOtp(message.Text) },
    });
    expect(verify.ok()).toBe(false);
    const body = await verify.json();
    expect(body.access_token).toBeUndefined();
    expect(JSON.stringify(body)).toMatch(/banned/i);
});
