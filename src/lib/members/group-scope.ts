import "server-only";
import type { createClient } from "@/lib/supabase/server";

/**
 * The groups this user may edit (plan D17): every group with groups.manage, the
 * ministries reporting to them with groups.manage_reporting, none otherwise. Read from
 * managed_group_ids(), the same function the database uses, so screens and RLS agree.
 */
export async function managedGroupIds(
    supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<Set<string>> {
    const { data, error } = await supabase.rpc("managed_group_ids");
    if (error) throw error;
    return new Set(data);
}

/** Whether this user may edit one group (D17). */
export async function canEditGroup(
    supabase: Awaited<ReturnType<typeof createClient>>,
    groupId: string,
): Promise<boolean> {
    return (await managedGroupIds(supabase)).has(groupId);
}
