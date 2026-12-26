/**
 * Throwaway accounts on Supabase local for tests that change a user (sign-in activates
 * an invited profile, sessions are created and ended). Uses the local secret key, which
 * playwright.config.ts reads from `supabase status`: never point this at staging or production.
 * Emails must be fake (`fakeEmail()` from fake-data/fixtures).
 */

type TestUserOptions = {
    status?: "invited" | "active";
    locale?: "en" | "vi";
    /** user_metadata.locale (email language), when it should differ from the profile. */
    metadataLocale?: "en" | "vi";
    /** Create the Auth user only, without a profile. */
    withoutProfile?: boolean;
};

function env() {
    const url = process.env.SUPABASE_URL!;
    const secretKey = process.env.SUPABASE_SECRET_KEY!;
    return {
        url,
        headers: {
            apikey: secretKey,
            Authorization: `Bearer ${secretKey}`,
            "Content-Type": "application/json",
        },
    };
}

/** Returns the Auth user id for an email, or undefined. */
export async function findUserId(email: string): Promise<string | undefined> {
    const { url, headers } = env();
    const res = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, {
        headers,
    });
    const { users } = (await res.json()) as {
        users: { id: string; email: string }[];
    };
    return users.find((u) => u.email === email)?.id;
}

/** Deletes the account and the member record the database created from it. */
export async function deleteTestUser(email: string): Promise<void> {
    const { url, headers } = env();
    await fetch(
        `${url}/rest/v1/people?email=eq.${encodeURIComponent(email)}&from_account=is.true`,
        { method: "DELETE", headers },
    );
    const id = await findUserId(email);
    if (id) {
        // By account too: a test may have changed the account's email.
        await fetch(
            `${url}/rest/v1/people?profile_id=eq.${id}&from_account=is.true`,
            { method: "DELETE", headers },
        );
        await fetch(`${url}/auth/v1/admin/users/${id}`, {
            method: "DELETE",
            headers,
        });
    }
}

/** (Re)creates a user with a Leader profile. Returns the user id. */
export async function createTestUser(
    email: string,
    {
        status = "active",
        locale = "en",
        metadataLocale = locale,
        withoutProfile = false,
    }: TestUserOptions = {},
): Promise<string> {
    const { url, headers } = env();
    await deleteTestUser(email);

    const res = await fetch(`${url}/auth/v1/admin/users`, {
        method: "POST",
        headers,
        body: JSON.stringify({
            email,
            email_confirm: true,
            user_metadata: { locale: metadataLocale },
        }),
    });
    if (!res.ok) throw new Error(`Could not create ${email}: ${res.status}`);
    const { id } = (await res.json()) as { id: string };

    if (!withoutProfile) {
        const now = new Date().toISOString();
        const profile = await fetch(`${url}/rest/v1/profiles`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                id,
                email,
                full_name: "Test Person",
                position_code: "leader",
                locale,
                status,
                activated_at: status === "invited" ? null : now,
            }),
        });
        if (!profile.ok) {
            throw new Error(
                `Could not create the profile of ${email}: ${profile.status} ${await profile.text()}`,
            );
        }
    }
    return id;
}

/** Reads one column of a profile with the secret key. */
export async function profileStatus(id: string): Promise<string | undefined> {
    const { url, headers } = env();
    const res = await fetch(
        `${url}/rest/v1/profiles?id=eq.${id}&select=status`,
        { headers },
    );
    const rows = (await res.json()) as { status: string }[];
    return rows[0]?.status;
}

/** Reads the Auth user's metadata with the secret key. */
export async function userMetadata(
    id: string,
): Promise<Record<string, unknown>> {
    const { url, headers } = env();
    const res = await fetch(`${url}/auth/v1/admin/users/${id}`, { headers });
    return ((await res.json()) as { user_metadata: Record<string, unknown> })
        .user_metadata;
}

/** Changes a profile with the secret key, as an administrator would (bypasses RLS). */
export async function updateProfile(
    id: string,
    patch: Record<string, unknown>,
): Promise<void> {
    const { url, headers } = env();
    const res = await fetch(`${url}/rest/v1/profiles?id=eq.${id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(patch),
    });
    if (!res.ok) {
        throw new Error(`Could not update profile ${id}: ${res.status}`);
    }
}

/** Reads a profile's language with the secret key. */
export async function profileLocale(id: string): Promise<string | undefined> {
    const { url, headers } = env();
    const res = await fetch(
        `${url}/rest/v1/profiles?id=eq.${id}&select=locale`,
        { headers },
    );
    const rows = (await res.json()) as { locale: string }[];
    return rows[0]?.locale;
}
