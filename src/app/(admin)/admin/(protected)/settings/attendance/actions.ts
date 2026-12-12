"use server";

import { revalidatePath } from "next/cache";
import { isDay } from "@/lib/attendance/dates";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export type StartDateResult =
    { ok: true } | { ok: false; error: "invalid" | "failed" };

/** Sets the attendance start date (005 plan D10; attendance.configure, System admin). */
export async function saveAttendanceStartDate(
    startDate: string,
): Promise<StartDateResult> {
    await requirePermission("attendance.configure");
    if (!isDay(startDate)) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("attendance_settings")
        .update({ start_date: startDate })
        .eq("id", true)
        .select("start_date");
    if (error || !data.length) {
        console.error("Save attendance start date failed:", error?.code);
        return { ok: false, error: "failed" };
    }
    revalidatePath("/admin", "layout");
    return { ok: true };
}
