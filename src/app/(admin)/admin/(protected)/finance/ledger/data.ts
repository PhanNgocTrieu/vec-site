import "server-only";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";

export type Choice = { id: string; name: string; archived: boolean };
export type CategoryChoice = Choice & { direction: "income" | "expense" };

/**
 * Funds, money accounts and categories with names in the reader's language, archived
 * ones included (old rows still name them; forms offer only those in use).
 */
export async function ledgerChoices(locale: string) {
    const supabase = await createClient();
    const [funds, accounts, categories] = await Promise.all([
        supabase
            .from("funds")
            .select("id, name_en, name_vi, archived_at, receives_offerings")
            .order("sort_order")
            .order("name_en"),
        supabase
            .from("money_accounts")
            .select("id, name, archived_at")
            .order("sort_order")
            .order("name"),
        supabase
            .from("finance_categories")
            .select("id, direction, name_en, name_vi, archived_at")
            .order("sort_order")
            .order("name_en"),
    ]);
    for (const r of [funds, accounts, categories]) if (r.error) throw r.error;
    return {
        funds: (funds.data ?? []).map((f) => ({
            id: f.id,
            name: fundName(f, locale),
            archived: f.archived_at !== null,
        })),
        accounts: (accounts.data ?? []).map((a) => ({
            id: a.id,
            name: a.name,
            archived: a.archived_at !== null,
        })),
        categories: (categories.data ?? []).map((c) => ({
            id: c.id,
            name: fundName(c, locale),
            direction: c.direction as "income" | "expense",
            archived: c.archived_at !== null,
        })),
    };
}

/** The names of donors on these rows (finance_donor_names(): finance.view only). */
export async function donorNames(ids: (string | null)[]) {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    if (wanted.length === 0) return new Map<string, string>();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("finance_donor_names", {
        p_ids: wanted,
    });
    if (error) throw error;
    return new Map((data ?? []).map((r) => [r.id, r.full_name]));
}

export const TX_COLUMNS =
    "id, occurred_on, kind, fund_id, account_id, amount, description, category_id, donor_person_id, transfer_id, attachment_path, voided_at, voided_by, void_reason, version, created_by, created_at";
