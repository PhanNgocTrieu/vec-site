"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

export type AccountLinkError = "notFound" | "taken" | "forbidden" | "failed";
export type AccountLinkResult =
    { ok: true } | { ok: false; error: AccountLinkError };

/**
 * Links an admin account to a person record, or unlinks it with null (users.manage, and members.view to see the record). One account links to at
 * most one person; link_person_account checks the permissions again.
 */
export async function linkAccount(
    personId: string,
    profileId: string | null,
): Promise<AccountLinkResult> {
    await requirePermission("users.manage");
    if (!isUuid(personId) || (profileId !== null && !isUuid(profileId)))
        return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("link_person_account", {
        p_person_id: personId,
        // Left out: unlink.
        p_profile_id: profileId ?? undefined,
    });
    if (!error) return { ok: true };
    switch (error.code) {
        case "23505":
            return { ok: false, error: "taken" };
        case "P0002":
            return { ok: false, error: "notFound" };
        case "42501":
            return { ok: false, error: "forbidden" };
        default:
            console.error("Link account failed:", error.code);
            return { ok: false, error: "failed" };
    }
}
