"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    mismatchSchema,
    offeringCountSchema,
    type OfferingCountInput,
} from "@/lib/validation/finance";

export type CountError =
    | "invalid"
    | "notFound"
    | "stale"
    | "ownCount"
    | "notWaiting"
    | "closedMonth"
    | "archived"
    | "forbidden"
    | "failed";
export type CountResult<T = undefined> =
    | ({ ok: true } & (T extends undefined ? object : { value: T }))
    | { ok: false; error: CountError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Maps a database error to what the page shows; logs only the error code. */
function failure(
    code: string | undefined,
    message: string | undefined,
    context: string,
): { ok: false; error: CountError } {
    switch (code) {
        case "40001":
            return { ok: false, error: "stale" };
        case "42501":
            // Confirming or checking one's own count (plan D8).
            return {
                ok: false,
                error: message?.includes("second person")
                    ? "ownCount"
                    : "forbidden",
            };
        case "55000":
            return {
                ok: false,
                error: message?.includes("closed")
                    ? "closedMonth"
                    : "notWaiting",
            };
        case "22023":
            return {
                ok: false,
                error: message?.includes("archived") ? "archived" : "invalid",
            };
        case "23514":
        case "23505":
            return { ok: false, error: "invalid" };
        case "P0002":
            return { ok: false, error: "notFound" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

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
