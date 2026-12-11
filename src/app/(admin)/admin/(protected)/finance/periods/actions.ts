"use server";

import { requirePermission } from "@/lib/auth/permissions";
import {
    financeFailure as failure,
    type FinanceResult,
} from "@/lib/finance/action-errors";
import { createClient } from "@/lib/supabase/server";
import { reasonSchema } from "@/lib/validation/finance";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Close a month (006 US8): in order, by the Treasurer; it becomes read-only. */
export async function closeMonth(month: string): Promise<FinanceResult> {
    await requirePermission("finance.record");
    if (!MONTH.test(month)) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("close_period", {
        p_month: `${month}-01`,
    });
    return error
        ? failure(error.code, error.message, "Close month")
        : { ok: true };
}

/** Reopen a closed month with a reason (006 US8): latest first; logged with the reason. */
export async function reopenMonth(
    month: string,
    reason: string,
): Promise<FinanceResult> {
    await requirePermission("finance.reopen");
    if (!MONTH.test(month)) return { ok: false, error: "invalid" };
    const parsed = reasonSchema.safeParse({ reason });
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("reopen_period", {
        p_month: `${month}-01`,
        p_reason: parsed.data.reason,
    });
    return error
        ? failure(error.code, error.message, "Reopen month")
        : { ok: true };
}
