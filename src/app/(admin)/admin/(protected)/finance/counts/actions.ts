"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    financeFailure as failure,
    type FinanceResult,
} from "@/lib/finance/action-errors";
import { createClient } from "@/lib/supabase/server";
import {
    mismatchSchema,
    offeringCountSchema,
    type OfferingCountInput,
} from "@/lib/validation/finance";

export type CountResult<T = undefined> = FinanceResult<T>;

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/**
 * Add a count (id null) or correct one's own open count (006 US2), with its lines, in one
 * transaction (save_offering_count()). Returns the count's id.
 */
export async function saveCount(
    id: string | null,
    input: OfferingCountInput,
    version?: number,
): Promise<CountResult<string>> {
    await requirePermission("offering_counts.enter");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = offeringCountSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("save_offering_count", {
        // The generated type says string, but the function takes null for a new count.
        p_id: id ?? (null as unknown as string),
        p_service_date: v.serviceDate,
        p_service_name: v.serviceName,
        p_note: v.note,
        p_lines: v.lines.map((l) => ({
            fund_id: l.fundId,
            amount: l.amount,
            from_fund_id: l.fromFundId || null,
        })),
        p_version: version,
    });
    if (error) return failure(error.code, error.message, "Save count");
    return { ok: true, value: data };
}

/** The second person confirms the amounts they counted again (plan D8). */
export async function confirmCount(
    id: string,
    version: number,
): Promise<CountResult> {
    await requirePermission("offering_counts.enter");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("confirm_offering_count", {
        p_id: id,
        p_version: version,
    });
    return error
        ? failure(error.code, error.message, "Confirm count")
        : { ok: true };
}

/** The second person found a different amount: back to the maker with a note. */
export async function reportMismatch(
    id: string,
    note: string,
    version: number,
): Promise<CountResult> {
    await requirePermission("offering_counts.enter");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = mismatchSchema.safeParse({ note });
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("mark_count_mismatch", {
        p_id: id,
        p_note: parsed.data.note,
        p_version: version,
    });
    return error
        ? failure(error.code, error.message, "Report mismatch")
        : { ok: true };
}

/** The Treasurer posts a confirmed count into a money account (006 US3). */
export async function postCount(
    id: string,
    accountId: string,
    version: number,
): Promise<CountResult> {
    await requirePermission("finance.record");
    if (!isUuid(id) || !isUuid(accountId)) {
        return { ok: false, error: "invalid" };
    }
    const supabase = await createClient();
    const { error } = await supabase.rpc("post_offering_count", {
        p_id: id,
        p_account_id: accountId,
        p_version: version,
    });
    return error
        ? failure(error.code, error.message, "Post count")
        : { ok: true };
}
