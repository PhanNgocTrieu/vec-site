"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    financeFailure as failure,
    type FinanceError,
    type FinanceResult,
} from "@/lib/finance/action-errors";
import { uploadExpenseRequestFile } from "@/lib/finance/file-storage";
import { createClient } from "@/lib/supabase/server";
import {
    expenseRequestSchema,
    payRequestSchema,
    reasonSchema,
    type ExpenseRequestInput,
    type PayRequestInput,
} from "@/lib/validation/finance";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

const FILE_ERRORS: Record<string, FinanceError> = {
    tooLarge: "fileTooLarge",
    wrongType: "fileWrongType",
    empty: "fileEmpty",
    denied: "forbidden",
};

/**
 * Send an expense request (006 US7) and, if given, attach its quote: the request is made
 * first, then the file goes to its folder and is linked. Returns the request's id; when
 * only the file failed, the request stays sent and `fileError` says why.
 */
export async function submitRequest(
    input: ExpenseRequestInput,
    upload?: FormData,
): Promise<FinanceResult<{ id: string; fileError?: FinanceError }>> {
    await requirePermission("expense_requests.create");
    const parsed = expenseRequestSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();
    const { data: id, error } = await supabase.rpc("submit_expense_request", {
        p_purpose: v.purpose,
        p_amount_estimate: v.amountEstimate,
        // The generated type says string, but the function takes null for no group.
        p_group_id: v.groupId || (null as unknown as string),
    });
    if (error) return failure(error.code, error.message, "Submit request");

    const file = upload?.get("file");
    if (file instanceof Blob && file.size > 0) {
        const uploaded = await uploadExpenseRequestFile(supabase, id, file);
        if ("problem" in uploaded) {
            return {
                ok: true,
                value: { id, fileError: FILE_ERRORS[uploaded.problem] },
            };
        }
        const linked = await supabase.rpc("attach_expense_request_file", {
            p_id: id,
            p_path: uploaded.path,
            p_version: 1,
        });
        if (linked.error) {
            const f = failure(
                linked.error.code,
                linked.error.message,
                "Attach quote",
            );
            return { ok: true, value: { id, fileError: f.error } };
        }
    }
    return { ok: true, value: { id } };
}

/** The requester cancels their own pending request. */
export async function cancelRequest(
    id: string,
    version: number,
): Promise<FinanceResult> {
    await requirePermission("expense_requests.create");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("cancel_expense_request", {
        p_id: id,
        p_version: version,
    });
    return error
        ? failure(error.code, error.message, "Cancel request")
        : { ok: true };
}

/** Core Team, Core Team Leader or Head Unit approve or reject (never their own). */
export async function reviewRequest(
    id: string,
    approve: boolean,
    reason: string,
    version: number,
): Promise<FinanceResult> {
    await requirePermission("expense_requests.review");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    let why: string | null = null;
    if (!approve) {
        const parsed = reasonSchema.safeParse({ reason });
        if (!parsed.success) return { ok: false, error: "invalid" };
        why = parsed.data.reason;
    }
    const supabase = await createClient();
    const { error } = await supabase.rpc("review_expense_request", {
        p_id: id,
        p_approve: approve,
        p_reason: why as unknown as string,
        p_version: version,
    });
    return error
        ? failure(error.code, error.message, "Review request")
        : { ok: true };
}

/** Someone with finance.record pays an approved request: an expense in the ledger, linked to it. */
export async function payRequest(
    id: string,
    input: PayRequestInput,
    version: number,
): Promise<FinanceResult<string>> {
    await requirePermission("finance.record");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = payRequestSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("pay_expense_request", {
        p_id: id,
        p_fund_id: v.fundId,
        p_account_id: v.accountId,
        p_amount: v.amount,
        p_occurred_on: v.occurredOn,
        p_note: v.note,
        p_version: version,
        p_category_id: v.categoryId || (null as unknown as string),
    });
    if (error) return failure(error.code, error.message, "Pay request");
    return { ok: true, value: data };
}
