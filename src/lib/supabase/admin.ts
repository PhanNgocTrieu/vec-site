import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabasePublicEnv } from "./env";

/**
 * Supabase client with the secret (service-role) key. It bypasses RLS, so:
 * - server code only (`server-only` makes the build fail if a client component imports it);
 * - only for what a user session cannot do (invite, ban, Auth admin API);
 * - check the caller's permission with requirePermission() first.
 * Writes made with it have no auth.uid(), so audit.log records them with actor_id null.
 */
export function createAdminClient() {
    const { url } = supabasePublicEnv();
    const secretKey = process.env.SUPABASE_SECRET_KEY;
    if (!secretKey) {
        throw new Error(
            "Missing SUPABASE_SECRET_KEY (server only, see .env.example)",
        );
    }
    return createClient<Database>(url, secretKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
        },
    });
}
