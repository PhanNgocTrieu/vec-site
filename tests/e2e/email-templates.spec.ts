import { expect, test, type APIRequestContext } from "@playwright/test";
import { fakeEmail } from "@fake-data/fixtures/emails";
import { clearMailbox, extractOtp, waitForEmail } from "./helpers/mailpit";

// Bilingual Supabase Auth emails (supabase/templates), switched on user_metadata.locale.
const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

test.skip(!SECRET_KEY || !PUBLISHABLE_KEY, "needs Supabase local");

const cases = [
    {
        locale: "vi",
        inviteSubject: "Lời mời vào trang quản lý Vision English Church",
        inviteText: "Bạn đã được mời",
        codeSubject: "Mã đăng nhập Vision English Church",
        codeText: "Mã đăng nhập của bạn là",
    },
    {
        locale: "en",
        inviteSubject: "Invitation to the Vision English Church admin",
        inviteText: "You have been invited",
        codeSubject: "Your Vision English Church sign-in code",
        codeText: "Your sign-in code is",
    },
    {
        // No language chosen yet: English.
        locale: undefined,
        inviteSubject: "Invitation to the Vision English Church admin",
        inviteText: "You have been invited",
        codeSubject: "Your Vision English Church sign-in code",
        codeText: "Your sign-in code is",
    },
];

function adminHeaders() {
    return { apikey: SECRET_KEY!, Authorization: `Bearer ${SECRET_KEY}` };
}

async function deleteUserIfExists(request: APIRequestContext, email: string) {
    const res = await request.get(
        `${SUPABASE_URL}/auth/v1/admin/users?per_page=1000`,
        {
            headers: adminHeaders(),
        },
    );
    const { users } = (await res.json()) as {
        users: { id: string; email: string }[];
    };
    const existing = users.find((u) => u.email === email);
    if (existing) {
        await request.delete(
            `${SUPABASE_URL}/auth/v1/admin/users/${existing.id}`,
            {
                headers: adminHeaders(),
            },
        );
    }
}

for (const c of cases) {
    const label = c.locale ?? "none";

    test(`invite email in ${label}`, async ({ request }, testInfo) => {
        const email = fakeEmail(`invite-${label}-${testInfo.project.name}`);
        await deleteUserIfExists(request, email);
        await clearMailbox(email);
        const since = new Date();

        const data: Record<string, string> = { full_name: "Test Person" };
        if (c.locale) data.locale = c.locale;
        const res = await request.post(`${SUPABASE_URL}/auth/v1/invite`, {
            headers: adminHeaders(),
            data: { email, data },
        });
        expect(res.ok()).toBe(true);

        const message = await waitForEmail(email, { since });
        expect(message.Subject).toBe(c.inviteSubject);
        expect(message.Text).toContain(c.inviteText);
        expect(message.Text).toContain("Test Person");
    });

    test(`sign-in code email in ${label}, and the code works`, async ({
        request,
    }, testInfo) => {
        const email = fakeEmail(`code-${label}-${testInfo.project.name}`);
        await deleteUserIfExists(request, email);
        const user_metadata: Record<string, string> = {};
        if (c.locale) user_metadata.locale = c.locale;
        await request.post(`${SUPABASE_URL}/auth/v1/admin/users`, {
            headers: adminHeaders(),
            data: { email, email_confirm: true, user_metadata },
        });
        await clearMailbox(email);
        const since = new Date();

        const otp = await request.post(`${SUPABASE_URL}/auth/v1/otp`, {
            headers: { apikey: PUBLISHABLE_KEY! },
            data: { email, create_user: false },
        });
        expect(otp.ok()).toBe(true);

        const message = await waitForEmail(email, { since });
        expect(message.Subject).toBe(c.codeSubject);
        expect(message.Text).toContain(c.codeText);

        const code = extractOtp(message.Text);
        const verify = await request.post(`${SUPABASE_URL}/auth/v1/verify`, {
            headers: { apikey: PUBLISHABLE_KEY! },
            data: { type: "email", email, token: code },
        });
        expect(verify.ok()).toBe(true);
        expect((await verify.json()).access_token).toBeTruthy();
    });
}
