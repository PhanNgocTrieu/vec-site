import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export type CurrentProfile = Pick<
    ProfileRow,
    | "id"
    | "full_name"
    | "email"
    | "position_code"
    | "locale"
    | "status"
    | "avatar_path"
>;

export type CurrentUser = {
    id: string;
    /** Null for a signed-in Auth user who has no profile (never invited). */
    profile: CurrentProfile | null;
    /** From my_permissions(): position ∪ responsibilities; empty unless the profile is active. */
    permissions: ReadonlySet<string>;
};

/**
 * The signed-in user, their profile and permissions, or null when signed out.
 * Cached for the current request: layout, page and helpers share one round of queries.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
    // Reading the session checks token expiry with Date.now(): per request only.
    await connection();
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return null;

    const [profileResult, permissionsResult] = await Promise.all([
        supabase
            .from("profiles")
            .select(
                "id, full_name, email, position_code, locale, status, avatar_path",
            )
            .eq("id", userId)
            .maybeSingle(),
        supabase.rpc("my_permissions"),
    ]);
    if (profileResult.error) throw profileResult.error;
    if (permissionsResult.error) throw permissionsResult.error;

    return {
        id: userId,
        profile: profileResult.data,
        permissions: new Set(permissionsResult.data ?? []),
    };
});
