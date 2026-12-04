import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabasePublicEnv } from "./env";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers, acting as the
 * signed-in user (RLS applies). Reads the request cookies, so call it only in admin code.
 */
export async function createClient() {
    const { url, publishableKey } = supabasePublicEnv();
    const cookieStore = await cookies();

    return createServerClient<Database>(url, publishableKey, {
        cookies: {
            getAll() {
                return cookieStore.getAll();
            },
            setAll(cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) =>
                        cookieStore.set(name, value, options),
                    );
                } catch {
                    // Called from a Server Component, where cookies are read-only.
                    // proxy.ts refreshes the session, so this is safe to ignore.
                }
            },
        },
    });
}
