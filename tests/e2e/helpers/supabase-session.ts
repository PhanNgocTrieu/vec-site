import { createServerClient } from "@supabase/ssr";
import type { BrowserContext } from "@playwright/test";

/**
 * Creates (if needed) a confirmed user on Supabase local and puts a signed-in
 * session into the browser context, using the same cookie format as the app.
 * Password sign-in is used only by tests; the app itself signs in by email code or Google.
 */
export async function signInAs(
    context: BrowserContext,
    email: string,
    baseURL: string,
) {
    const url = process.env.SUPABASE_URL!;
    const secretKey = process.env.SUPABASE_SECRET_KEY!;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY!;
    const password = `test-only-${email}`;

    await fetch(`${url}/auth/v1/admin/users`, {
        method: "POST",
        headers: {
            apikey: secretKey,
            Authorization: `Bearer ${secretKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password, email_confirm: true }),
    });

    const jar: { name: string; value: string }[] = [];
    const supabase = createServerClient(url, publishableKey, {
        cookies: {
            getAll: () => jar,
            setAll: (cookies) => {
                for (const { name, value } of cookies) {
                    const i = jar.findIndex((c) => c.name === name);
                    if (i >= 0) jar[i] = { name, value };
                    else jar.push({ name, value });
                }
            },
        },
    });

    const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });
    if (error) throw error;

    await context.addCookies(jar.map((c) => ({ ...c, url: baseURL })));
}
