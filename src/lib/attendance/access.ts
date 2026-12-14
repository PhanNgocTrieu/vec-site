import "server-only";

import { can } from "@/lib/auth/permissions";
import type { CurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Who reads attendance totals (005 spec, permissions; plan D6): Head Unit, Core Team
 * Leader and the Secretary (all groups), Core Team (the groups reporting to them), and
 * group leads and deputies (their own groups). The database scopes the rows itself.
 */
export async function canSeeAttendance(user: CurrentUser): Promise<boolean> {
    if (
        can(user, "attendance.view_all") ||
        can(user, "attendance.view_reporting")
    )
        return true;
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("my_roll_groups");
    if (error) throw error;
    return data.length > 0;
}
