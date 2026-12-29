"use server";

import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    logisticsSchema,
    sermonCellSchema,
    type SermonField,
} from "@/lib/validation/sermons";

export type SermonResult =
    { ok: true } | { ok: false; error: "forbidden" | "invalid" | "failed" };

function result(error: { code?: string } | null): SermonResult {
    if (!error) return { ok: true };
    if (error.code === "42501") return { ok: false, error: "forbidden" };
    console.error("Save schedule failed:", error.code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Saves one cell of a Sunday (sermons.manage; RLS checks it again). */
export async function saveSermonCell(
    sunday: string,
    field: SermonField,
    value: string,
): Promise<SermonResult> {
    await requirePermission("sermons.manage");
    const parsed = sermonCellSchema.safeParse({ sunday, field, value });
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const cell = v.value || null;
    const supabase = await createClient();
    // The row of a Sunday appears with its first filled cell.
    const { error } = await supabase.from("sermon_schedule").upsert(
        {
            sunday: v.sunday,
            opening_prayer: v.field === "opening_prayer" ? cell : undefined,
            worship_leader: v.field === "worship_leader" ? cell : undefined,
            preacher: v.field === "preacher" ? cell : undefined,
            interpreter: v.field === "interpreter" ? cell : undefined,
            welcoming: v.field === "welcoming" ? cell : undefined,
        },
        { onConflict: "sunday" },
    );
    return result(error);
}

/** Saves the cell group in charge of logistics in a month (sermons.manage; RLS checks it again). */
export async function saveLogistics(
    month: string,
    groupId: string,
): Promise<SermonResult> {
    await requirePermission("sermons.manage");
    const parsed = logisticsSchema.safeParse({ month, groupId });
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    if (parsed.data.groupId) {
        const { data: group } = await supabase
            .from("groups")
            .select("kind")
            .eq("id", parsed.data.groupId)
            .maybeSingle();
        if (group?.kind !== "small_group")
            return { ok: false, error: "invalid" };
    }
    const { error } = await supabase.from("schedule_logistics").upsert(
        {
            month: parsed.data.month,
            group_id: parsed.data.groupId || null,
            // The name typed before groups were chosen from a list.
            person: null,
        },
        { onConflict: "month" },
    );
    return result(error);
}
