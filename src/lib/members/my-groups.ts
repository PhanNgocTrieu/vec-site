import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { GroupKind } from "@/lib/validation/group";

export type MyGroupRelation = "lead" | "deputy" | "care";

export type MyGroup = {
    id: string;
    kind: GroupKind;
    nameEn: string | null;
    nameVi: string | null;
    relation: MyGroupRelation;
    memberCount: number;
};

/**
 * The signed-in user's groups (004 US10, plan D30): lead or deputy (PIC) and groups
 * reporting to them (Care), not archived. Empty when the account has no person record.
 */
export async function myGroupOverview(
    supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<MyGroup[]> {
    const { data, error } = await supabase.rpc("my_group_overview");
    if (error) throw error;
    return data.map((g) => ({
        id: g.group_id,
        kind: g.kind as GroupKind,
        nameEn: g.name_en,
        nameVi: g.name_vi,
        relation: g.relation as MyGroupRelation,
        memberCount: g.member_count,
    }));
}
