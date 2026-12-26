"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export type OrgResult = { ok: true } | { ok: false };

/** Which Core Team appointment looks after a department or cell group (org_chart.manage). */
export async function setOverseer(
    groupId: string,
    overseerId: string,
): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    const input = z
        .object({
            groupId: z.uuid(),
            overseerId: z.union([z.literal(""), z.uuid()]),
        })
        .safeParse({ groupId, overseerId });
    if (!input.success) return { ok: false };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .update({ overseer_id: input.data.overseerId || null })
        .eq("id", input.data.groupId)
        .select("id");
    if (error) console.error("Set overseer failed:", error.code);
    return { ok: !error && data.length > 0 };
}

/** Saves the order of the boxes of one level (org_chart.manage). */
export async function orderBoxes(ids: string[]): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    const input = z.array(z.uuid()).max(50).safeParse(ids);
    if (!input.success) return { ok: false };
    const supabase = await createClient();
    for (const [i, id] of input.data.entries()) {
        const { error } = await supabase
            .from("leader_assignments")
            .update({ chart_order: i + 1 })
            .eq("id", id);
        if (error) {
            console.error("Order org chart failed:", error.code);
            return { ok: false };
        }
    }
    return { ok: true };
}
