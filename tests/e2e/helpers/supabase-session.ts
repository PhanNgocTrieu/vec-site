import { createServerClient } from "@supabase/ssr";
import type { Browser, BrowserContext, TestInfo } from "@playwright/test";

/**
 * Signs a user in on Supabase local and puts the session into the browser context,
 * using the same cookie format as the app. Pass an email for a new throwaway user
 * without a profile, or a seeded fake account ({ email, id }) from fake-data/fixtures.
 * Password sign-in is used only by tests; the app itself signs in by email code or Google.
 */
export async function signInAs(
    context: BrowserContext,
    user: string | { email: string; id: string },
    baseURL: string,
) {
    const { jar } = await signedInClient(user);
    await context.addCookies(jar.map((c) => ({ ...c, url: baseURL })));
}

/**
 * Signs a user in on Supabase local and returns the client acting as them (RLS and
 * Storage policies apply) with the session cookies, for tests that call the API directly.
 */
export async function signedInClient(
    user: string | { email: string; id: string },
) {
    const email = typeof user === "string" ? user : user.email;
    const url = process.env.SUPABASE_URL!;
    const secretKey = process.env.SUPABASE_SECRET_KEY!;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY!;
    const password = `test-only-${email}`;

    const headers = {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
    };
    const setPassword = async () => {
        if (typeof user === "string") {
            // New throwaway user (no profile).
            await fetch(`${url}/auth/v1/admin/users`, {
                method: "POST",
                headers,
                body: JSON.stringify({ email, password, email_confirm: true }),
            });
            return;
        }
        // Seeded fake account (fake-data/seed): give it a test-only password.
        const res = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
            method: "PUT",
            headers,
            body: JSON.stringify({ password }),
        });
        if (!res.ok)
            throw new Error(`Could not prepare ${email}: ${res.status}`);
    };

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

    // Tests running in parallel may prepare the same seeded account at the same moment,
    // and a sign-in can then fail once: try first, set the password only when needed, retry.
    let { error } = await supabase.auth.signInWithPassword({ email, password });
    for (let attempt = 0; error && attempt < 5; attempt++) {
        // Spread the retries of parallel tests apart.
        if (attempt > 0) {
            await new Promise((r) => setTimeout(r, 200 + Math.random() * 400));
        }
        await setPassword();
        ({ error } = await supabase.auth.signInWithPassword({
            email,
            password,
        }));
    }
    if (error) throw error;
    return { supabase, jar };
}

/**
 * A second person's browser, signed in, on the same device as the project (phone or
 * desktop), for tests where two people take turns. Close its context when done.
 */
export async function personPage(
    browser: Browser,
    testInfo: TestInfo,
    user: { email: string; id: string },
    baseURL: string,
) {
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } =
        testInfo.project.use;
    const context = await browser.newContext({
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        baseURL,
    });
    await signInAs(context, user, baseURL);
    return { context, page: await context.newPage() };
}
