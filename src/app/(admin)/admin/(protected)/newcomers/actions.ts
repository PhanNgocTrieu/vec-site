"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    newcomerEditSchema,
    type NewcomerEditInput,
} from "@/lib/validation/attendance";

export type EraseNewcomerResult =
    { ok: true } | { ok: false; error: "notFound" | "failed" };

/**
 * Erases a newcomer on request (005 plan D9; newcomers.manage, Secretary). Their visits
 * stay in the Sunday totals as newcomers without details.
 */
export async function eraseNewcomer(id: string): Promise<EraseNewcomerResult> {
    await requirePermission("newcomers.manage");
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("erase_newcomer", { p_id: id });
    if (!error) return { ok: true };
    if (error.code === "P0002") return { ok: false, error: "notFound" };
    console.error("Erase newcomer failed:", error.code);
    return { ok: false, error: "failed" };
}

export type UpdateNewcomerResult =
    | { ok: true }
    | { ok: false; error: "notFound" | "stale" | "invalid" | "failed" };

/**
 * Corrects what was recorded about a newcomer (spec v0.9 US2, plan D19; newcomers.manage,
 * Secretary). update_newcomer() refuses a stale version and writes the audit log.
 */
export async function updateNewcomer(
    id: string,
    version: number,
    input: NewcomerEditInput,
): Promise<UpdateNewcomerResult> {
    await requirePermission("newcomers.manage");
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const parsed = newcomerEditSchema.safeParse(input);
    if (!parsed.success || !Number.isInteger(version))
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("update_newcomer", {
        p_id: id,
        p_full_name: parsed.data.fullName,
        p_phone: parsed.data.phone || (null as unknown as string),
        p_email: parsed.data.email,
        p_note: parsed.data.note || (null as unknown as string),
        p_version: version,
    });
    if (!error) return { ok: true };
    if (error.code === "40001") return { ok: false, error: "stale" };
    if (error.code === "22023") return { ok: false, error: "notFound" };
    console.error("Update newcomer failed:", error.code);
    return { ok: false, error: "failed" };
}
