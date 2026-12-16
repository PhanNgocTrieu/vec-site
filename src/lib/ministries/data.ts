import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { sortPlanGroups, type PlanGroup } from "@/lib/ministries/pinned";

export type PlanGroupRow = PlanGroup & { canEdit: boolean; archived: boolean };

/** Groups for the Plans filter and forms (plan_groups(), D10), pinned ministries first. */
export async function planGroups(
    supabase: SupabaseClient<Database>,
    locale: string,
): Promise<PlanGroupRow[]> {
    const { data, error } = await supabase.rpc("plan_groups");
    if (error) throw error;
    return sortPlanGroups(
        data.map((g) => ({
            id: g.id,
            kind: g.kind,
            nameEn: g.name_en,
            nameVi: g.name_vi,
            canEdit: g.can_edit,
            archived: g.archived,
        })),
        locale,
    );
}

export type Person = { id: string; fullName: string };

/** Active admin users, for "person in charge" and "given to" (D2). Empty when not allowed. */
export async function assignablePeople(
    supabase: SupabaseClient<Database>,
): Promise<Person[]> {
    const { data, error } = await supabase.rpc("assignable_profiles");
    if (error) {
        if (error.code === "42501") return [];
        throw error;
    }
    return data.map((p) => ({ id: p.id, fullName: p.full_name }));
}
