import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { conflictsOf, type ScheduleConflict } from "./group-schedule";

/**
 * Departments the person is in that meet at the same time as this one (004 v1.6, plan
 * D34). Empty when the group is not a department with a meeting time, or the person is
 * in it already. Read with the caller's rights (ministry_schedule_conflicts is invoker).
 */
export async function scheduleConflicts(
    supabase: Awaited<ReturnType<typeof createClient>>,
    personId: string,
    groupId: string,
): Promise<ScheduleConflict[]> {
    const { data, error } = await supabase.rpc("ministry_schedule_conflicts", {
        p_person_id: personId,
        p_group_id: groupId,
    });
    if (error) throw error;
    return conflictsOf(data);
}
