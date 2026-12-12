"use server";

import { z } from "zod";
import { can, requireActiveUser } from "@/lib/auth/permissions";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import { rollRef, type RollRef } from "@/lib/validation/attendance";

export type AttendanceError = "closed" | "forbidden" | "invalid" | "failed";
export type AttendanceResult =
    { ok: true; present: number } | { ok: false; error: AttendanceError };

function failure(code: string | undefined, context: string): AttendanceResult {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "55000") return { ok: false, error: "closed" };
    if (code === "22023") return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/**
 * Marks one person present or absent on a roll (005 US1, plan D2). The database checks
 * that the caller leads the group and that the meeting is still open (D5).
 */
export async function toggleAttendance(
    roll: RollRef,
    personId: string,
    present: boolean,
): Promise<AttendanceResult> {
    await requireActiveUser();
    const parsed = rollRef.safeParse(roll);
    if (!parsed.success || !z.uuid().safeParse(personId).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_attendance", {
        p_kind: parsed.data.kind,
        p_group_id: parsed.data.groupId,
        p_date: parsed.data.date,
        p_person_id: personId,
        p_present: present,
    });
    if (error) return failure(error.code, "Mark attendance");
    return { ok: true, present: data };
}

/** "Nobody came": records the roll empty, so the meeting counts as taken (D2). */
export async function markNobodyCame(roll: RollRef): Promise<AttendanceResult> {
    await requireActiveUser();
    const parsed = rollRef.safeParse(roll);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("open_empty_roll", {
        p_kind: parsed.data.kind,
        p_group_id: parsed.data.groupId,
        p_date: parsed.data.date,
    });
    if (error) return failure(error.code, "Record empty roll");
    return { ok: true, present: data };
}

/**
 * Visitors to add to a roll: people in the church list by name (D4). Leads, and the
 * Secretary for Sunday rolls (D19).
 */
export async function findPeopleForAttendance(
    query: string,
): Promise<PersonChoice[]> {
    const user = await requireActiveUser();
    const supabase = await createClient();
    if (!can(user, "attendance.record_sunday")) {
        const { data, error } = await supabase.rpc("my_roll_groups");
        if (error || !data.length) return [];
    }
    return lookupPeople(supabase, query);
}
