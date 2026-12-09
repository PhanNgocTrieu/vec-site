"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { REASON_MAX } from "@/lib/validation/member-change";

export type ReviewError =
    | "notFound"
    | "alreadyReviewed"
    | "reasonRequired"
    | "invalid"
    | "forbidden"
    | "failed";
export type ReviewResult = { ok: true } | { ok: false; error: ReviewError };

/**
 * Approve (applies the changes to the record) or reject with a reason a member change
 * request (004 US11, plan D20; member_changes.review). review_member_change checks the
 * permission again and reviews a request only once.
 */
export async function reviewMemberChange(
    requestId: string,
    approve: boolean,
    reason = "",
): Promise<ReviewResult> {
    await requirePermission("member_changes.review");
    if (!z.uuid().safeParse(requestId).success)
        return { ok: false, error: "notFound" };
    const clean = reason.trim();
    if (!approve && !clean) return { ok: false, error: "reasonRequired" };
    if (clean.length > REASON_MAX) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("review_member_change", {
        p_request_id: requestId,
        p_approve: approve,
        p_reason: clean || undefined,
    });
    if (!error) return { ok: true };
    switch (error.code) {
        case "P0002":
            return { ok: false, error: "notFound" };
        case "55000":
            return { ok: false, error: "alreadyReviewed" };
        case "22023":
            return { ok: false, error: "reasonRequired" };
        case "23514":
        case "23505":
            return { ok: false, error: "invalid" };
        case "42501":
            return { ok: false, error: "forbidden" };
        default:
            console.error("Review member change failed:", error.code);
            return { ok: false, error: "failed" };
    }
}
