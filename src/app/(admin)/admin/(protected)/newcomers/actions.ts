"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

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
