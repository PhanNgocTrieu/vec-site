import type { createClient } from "@/lib/supabase/server";
import type { Precision } from "@/lib/members/milestone-date";

export type MyMilestone = {
    id: string;
    nameEn: string;
    nameVi: string;
    occurredOn: string;
    precision: Precision;
    note: string | null;
};

/**
 * The signed-in user's own milestones, oldest first (004 US4 v1.5, plan D32), through
 * my_milestones(): read only, no members.view needed.
 */
export async function myMilestones(
    supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<MyMilestone[]> {
    const { data, error } = await supabase.rpc("my_milestones");
    if (error) throw error;
    return data.map((m) => ({
        id: m.id,
        nameEn: m.name_en,
        nameVi: m.name_vi,
        occurredOn: m.occurred_on,
        precision: m.precision as Precision,
        note: m.note,
    }));
}
