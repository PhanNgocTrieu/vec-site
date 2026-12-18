"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    financeFailure as failure,
    type FinanceResult,
} from "@/lib/finance/action-errors";
import {
    checkUploadedFinanceFile,
    prepareTransactionUpload,
} from "@/lib/finance/file-storage";
import { fileError, type FinanceUpload } from "@/lib/finance/upload-errors";
import { balancesBy } from "@/lib/finance/ledger";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import {
    reasonSchema,
    transactionSchema,
    transferSchema,
    type TransactionInput,
    type TransferInput,
} from "@/lib/validation/finance";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** What a fund holds now: the sum of its rows that are not voided (plan D3). */
async function fundBalance(
    supabase: Supabase,
    fundId: string,
    skipId?: string,
) {
    const { data, error } = await supabase
        .from("finance_transactions")
        .select("id, kind, amount")
        .eq("fund_id", fundId)
        .is("voided_at", null);
    if (error) throw error;
    const rows = (data ?? []).filter((r) => r.id !== skipId);
    return balancesBy(rows, () => fundId).get(fundId) ?? 0;
}

export type SaveTransactionResult =
    | FinanceResult<{ id: string }>
    | { ok: false; error: "overBalance"; balance: number };

/**
 * Add (id null) or change an income or expense (006 US4, US5), straight into the table:
 * RLS lets only finance.record write, the triggers refuse archived items. An expense
 * above what the fund holds needs `overBalanceOk` (spec: warn, then the recorder may
 * still save). The receipt, if any, is added afterwards (prepareReceiptUpload()), so a
 * refused file never makes the user record the entry twice.
 */
export async function saveTransaction(
    id: string | null,
    input: TransactionInput,
    options: { version?: number; overBalanceOk?: boolean },
): Promise<SaveTransactionResult> {
    await requirePermission("finance.record");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = transactionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();

    if (v.kind === "expense" && !options.overBalanceOk) {
        const balance = await fundBalance(supabase, v.fundId, id ?? undefined);
        if (v.amount > balance) {
            return { ok: false, error: "overBalance", balance };
        }
    }

    const row = {
        occurred_on: v.occurredOn,
        fund_id: v.fundId,
        account_id: v.accountId,
        amount: v.amount,
        category_id: v.categoryId || null,
        description: v.description || null,
        donor_person_id: v.kind === "income" ? v.donorPersonId || null : null,
    };
    let txId = id;
    if (id === null) {
        const { data, error } = await supabase
            .from("finance_transactions")
            .insert({ ...row, kind: v.kind })
            .select("id")
            .single();
        if (error) return failure(error.code, error.message, "Add transaction");
        txId = data.id;
    } else {
        const { data, error } = await supabase
            .from("finance_transactions")
            .update(row)
            .eq("id", id)
            .eq("version", options.version ?? -1)
            .select("id");
        if (error)
            return failure(error.code, error.message, "Save transaction");
        if (!data?.length) return { ok: false, error: "stale" };
    }

    return { ok: true, value: { id: txId! } };
}

/**
 * Step 1 of adding or replacing a receipt (finance.record): a signed link for the browser
 * to upload the file straight to Storage. Then attachReceipt() checks and links it.
 */
export async function prepareReceiptUpload(
    id: string,
    size: number,
    mime: string,
): Promise<FinanceResult<FinanceUpload>> {
    await requirePermission("finance.record");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const link = await prepareTransactionUpload(
        await createClient(),
        id,
        size,
        mime,
    );
    return "problem" in link
        ? { ok: false, error: fileError(link.problem) }
        : { ok: true, value: link };
}

/** Step 3: checks the uploaded receipt and links it (the old file stays in Storage, D4). */
export async function attachReceipt(
    id: string,
    path: string,
): Promise<FinanceResult> {
    await requirePermission("finance.record");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const checked = await checkUploadedFinanceFile(
        supabase,
        `transactions/${id}`,
        path,
    );
    if (!checked.ok) return { ok: false, error: fileError(checked.problem) };
    const { error } = await supabase
        .from("finance_transactions")
        .update({ attachment_path: path })
        .eq("id", id);
    return error
        ? failure(error.code, error.message, "Attach receipt")
        : { ok: true };
}

/** Void a transaction (and its transfer pair) with a reason; it stays visible (D4). */
export async function voidTransaction(
    id: string,
    reason: string,
    version: number,
): Promise<FinanceResult> {
    await requirePermission("finance.record");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = reasonSchema.safeParse({ reason });
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("void_transaction", {
        p_id: id,
        p_reason: parsed.data.reason,
        p_version: version,
    });
    return error
        ? failure(error.code, error.message, "Void transaction")
        : { ok: true };
}

/** Move money between funds or money accounts: a matching pair (record_transfer()). */
export async function recordTransfer(
    input: TransferInput,
): Promise<FinanceResult<string>> {
    await requirePermission("finance.record");
    const parsed = transferSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("record_transfer", {
        p_from_fund: v.fromFundId,
        p_from_account: v.fromAccountId,
        p_to_fund: v.toFundId,
        p_to_account: v.toAccountId,
        p_amount: v.amount,
        p_occurred_on: v.occurredOn,
        p_description: v.description,
    });
    if (error) return failure(error.code, error.message, "Record transfer");
    return { ok: true, value: data };
}

/** People matching a name, to record who gave (person_lookup(): name and household). */
export async function findDonors(query: string): Promise<PersonChoice[]> {
    await requirePermission("finance.record");
    return lookupPeople(await createClient(), query);
}
