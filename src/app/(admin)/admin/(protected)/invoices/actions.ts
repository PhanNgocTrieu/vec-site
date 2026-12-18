"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    financeFailure as failure,
    type FinanceResult,
} from "@/lib/finance/action-errors";
import {
    checkUploadedFinanceFile,
    prepareExpenseRequestUpload,
} from "@/lib/finance/file-storage";
import { fileError, type FinanceUpload } from "@/lib/finance/upload-errors";
import { createClient } from "@/lib/supabase/server";
import {
    expenseRequestSchema,
    payRequestSchema,
    reasonSchema,
    type ExpenseRequestInput,
    type PayRequestInput,
} from "@/lib/validation/finance";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/**
 * Send an expense request (006 US7). Returns its id; a quote, if any, is added afterwards
 * (prepareQuoteUpload(), then attachQuote()), so a refused file leaves the request sent.
 */
export async function submitRequest(
    input: ExpenseRequestInput,
): Promise<FinanceResult<{ id: string }>> {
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
    return { ok: true, value: { id } };
}

/**
 * Step 1 of a quote for one's own pending request: a signed link for the browser to
 * upload the file straight to Storage (the Storage policy checks whose request it is).
 */
export async function prepareQuoteUpload(
    id: string,
    size: number,
    mime: string,
): Promise<FinanceResult<FinanceUpload>> {
    await requirePermission("expense_requests.create");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const link = await prepareExpenseRequestUpload(
        await createClient(),
        id,
        size,
        mime,
    );
    return "problem" in link
        ? { ok: false, error: fileError(link.problem) }
        : { ok: true, value: link };
}

/** Step 3: checks the uploaded quote and links it to the request (first version). */
export async function attachQuote(
    id: string,
    path: string,
): Promise<FinanceResult> {
    await requirePermission("expense_requests.create");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const checked = await checkUploadedFinanceFile(
        supabase,
        `expense-requests/${id}`,
        path,
    );
    if (!checked.ok) return { ok: false, error: fileError(checked.problem) };
    const { error } = await supabase.rpc("attach_expense_request_file", {
        p_id: id,
        p_path: path,
        p_version: 1,
    });
    return error
        ? failure(error.code, error.message, "Attach quote")
        : { ok: true };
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
