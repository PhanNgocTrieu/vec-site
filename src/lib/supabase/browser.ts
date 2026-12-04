import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabasePublicEnv } from "./env";

/** Supabase client for client components. Publishable key only: every query is bound by RLS. */
export function createClient() {
    const { url, publishableKey } = supabasePublicEnv();
    return createBrowserClient<Database>(url, publishableKey);
}
