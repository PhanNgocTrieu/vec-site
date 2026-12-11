"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    financeFailure as failure,
    type FinanceResult,
} from "@/lib/finance/action-errors";
import { createClient } from "@/lib/supabase/server";
import {
    reportCommentSchema,
    type ReportCommentInput,
} from "@/lib/validation/finance";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// Who may comment or mark a month checked is decided by RLS (can_comment_finance():
// finance.comment, or the Core Team member the Treasury group reports to; plan D18).
// Every one of them has finance.view, which the server checks first.

/** Adds a comment to the report of a month (006 US10). */
export async function addReportComment(
    month: string,
    input: ReportCommentInput,
): Promise<FinanceResult> {
    await requirePermission("finance.view");
    if (!MONTH.test(month)) return { ok: false, error: "invalid" };
    const parsed = reportCommentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase
        .from("finance_report_comments")
        .insert({ month: `${month}-01`, body: parsed.data.body });
    return error
        ? failure(error.code, error.message, "Add report comment")
        : { ok: true };
}

/** Changes the text of the user's own comment; RLS refuses anyone else's. */
export async function editReportComment(
    commentId: string,
    input: ReportCommentInput,
): Promise<FinanceResult> {
    await requirePermission("finance.view");
    if (!z.uuid().safeParse(commentId).success)
        return { ok: false, error: "notFound" };
    const parsed = reportCommentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("finance_report_comments")
        .update({ body: parsed.data.body })
        .eq("id", commentId)
        .select("id");
    if (error) return failure(error.code, error.message, "Edit report comment");
    // Not the author, no longer allowed to comment, or the comment is gone.
    return data.length ? { ok: true } : { ok: false, error: "forbidden" };
}

/** Records that the user checked the report of a month (006 US10): once per person. */
export async function markMonthChecked(month: string): Promise<FinanceResult> {
    await requirePermission("finance.view");
    if (!MONTH.test(month)) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase
        .from("finance_report_reviews")
        .insert({ month: `${month}-01` });
    // 23505: already checked by this person (another tab): that is what was asked.
    if (error?.code === "23505") return { ok: true };
    return error
        ? failure(error.code, error.message, "Mark month checked")
        : { ok: true };
}
