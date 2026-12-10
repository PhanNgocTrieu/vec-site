"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    categorySchema,
    fundSchema,
    moneyAccountSchema,
    openingBalanceSchema,
    type CategoryInput,
    type FundInput,
    type MoneyAccountInput,
    type OpeningBalanceInput,
} from "@/lib/validation/finance";

export type SettingsError =
    | "invalid"
    | "notFound"
    | "offeringFundTaken"
    | "archived"
    | "closedMonth"
    | "failed";
export type SettingsResult = { ok: true } | { ok: false; error: SettingsError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Maps a database error to what the form shows; logs only the error code. */
function failure(code: string | undefined, context: string): SettingsResult {
    switch (code) {
        // funds_one_offering_fund: another fund already receives offerings (plan D9).
        case "23505":
            return { ok: false, error: "offeringFundTaken" };
        case "55000":
            return { ok: false, error: "closedMonth" };
        case "22023":
            return { ok: false, error: "archived" };
        case "23514":
            return { ok: false, error: "invalid" };
        case "P0002":
            return { ok: false, error: "notFound" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

const updated = (
    res: { data: { id: string }[] | null; error: { code?: string } | null },
    context: string,
): SettingsResult =>
    res.error
        ? failure(res.error.code, context)
        : res.data?.length
          ? { ok: true }
          : { ok: false, error: "notFound" };

// Funds (US1) ---------------------------------------------------------------------------

const fundColumns = (v: z.output<typeof fundSchema>) => ({
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    description_en: v.descriptionEn || null,
    description_vi: v.descriptionVi || null,
    receives_offerings: v.receivesOfferings,
});

export async function saveFund(
    id: string | null,
    input: FundInput,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_funds");
    const parsed = fundSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    if (!id) {
        const { error } = await supabase
            .from("funds")
            .insert(fundColumns(parsed.data));
        return error ? failure(error.code, "Add fund") : { ok: true };
    }
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    return updated(
        await supabase
            .from("funds")
            .update(fundColumns(parsed.data))
            .eq("id", id)
            .select("id"),
        "Update fund",
    );
}

/** Stops or resumes using a fund. Its entries stay; an archived fund takes no new ones. */
export async function setFundArchived(
    id: string,
    archived: boolean,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_funds");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    return updated(
        await supabase
            .from("funds")
            .update({
                archived_at: archived ? new Date().toISOString() : null,
                // An archived fund no longer receives offerings (plan D9).
                ...(archived ? { receives_offerings: false } : {}),
            })
            .eq("id", id)
            .select("id"),
        "Archive fund",
    );
}

// Money accounts (US1, D11) ----------------------------------------------------------------

const accountColumns = (v: z.output<typeof moneyAccountSchema>) => ({
    name: v.name,
    bank_name: v.kind === "bank" ? v.bankName : null,
    account_last4: v.kind === "bank" ? v.accountLast4 : null,
});

export async function saveMoneyAccount(
    id: string | null,
    input: MoneyAccountInput,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_funds");
    const parsed = moneyAccountSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    if (!id) {
        const { error } = await supabase.from("money_accounts").insert({
            kind: parsed.data.kind,
            ...accountColumns(parsed.data),
        });
        return error ? failure(error.code, "Add money account") : { ok: true };
    }
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    // The kind of an account never changes: read it, so a bank keeps its details.
    const { data: current, error: readError } = await supabase
        .from("money_accounts")
        .select("kind")
        .eq("id", id)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read money account");
    if (!current) return { ok: false, error: "notFound" };
    const again = moneyAccountSchema.safeParse({
        ...input,
        kind: current.kind,
    });
    if (!again.success) return { ok: false, error: "invalid" };
    return updated(
        await supabase
            .from("money_accounts")
            .update(accountColumns(again.data))
            .eq("id", id)
            .select("id"),
        "Update money account",
    );
}

export async function setMoneyAccountArchived(
    id: string,
    archived: boolean,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_funds");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    return updated(
        await supabase
            .from("money_accounts")
            .update({ archived_at: archived ? new Date().toISOString() : null })
            .eq("id", id)
            .select("id"),
        "Archive money account",
    );
}

// Categories (US1) -----------------------------------------------------------------------

export async function saveCategory(
    id: string | null,
    input: CategoryInput,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_categories");
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const names = {
        name_en: parsed.data.nameEn || null,
        name_vi: parsed.data.nameVi || null,
    };
    const supabase = await createClient();
    if (!id) {
        const { error } = await supabase
            .from("finance_categories")
            .insert({ direction: parsed.data.direction, ...names });
        return error ? failure(error.code, "Add category") : { ok: true };
    }
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    // The direction (income or expense) never changes once entries may use it.
    return updated(
        await supabase
            .from("finance_categories")
            .update(names)
            .eq("id", id)
            .select("id"),
        "Update category",
    );
}

export async function setCategoryArchived(
    id: string,
    archived: boolean,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_categories");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    return updated(
        await supabase
            .from("finance_categories")
            .update({ archived_at: archived ? new Date().toISOString() : null })
            .eq("id", id)
            .select("id"),
        "Archive category",
    );
}

// Treasury group (D18) and opening balances (D2) ----------------------------------------------

export async function setTreasuryGroup(
    groupId: string | null,
): Promise<SettingsResult> {
    await requirePermission("finance.manage_funds");
    if (groupId !== null && !isUuid(groupId)) {
        return { ok: false, error: "invalid" };
    }
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("finance_settings")
        .update({ treasury_group_id: groupId })
        .eq("id", true)
        .select("id");
    if (error) return failure(error.code, "Set treasury group");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** An opening balance is a ledger entry (kind opening), so only the Treasurer adds it. */
export async function addOpeningBalance(
    input: OpeningBalanceInput,
): Promise<SettingsResult> {
    await requirePermission("finance.record");
    const parsed = openingBalanceSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.from("finance_transactions").insert({
        kind: "opening",
        fund_id: parsed.data.fundId,
        account_id: parsed.data.accountId,
        occurred_on: parsed.data.occurredOn,
        amount: parsed.data.amount,
    });
    return error ? failure(error.code, "Add opening balance") : { ok: true };
}
