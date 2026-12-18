import "server-only";
import { fundName } from "@/lib/finance/summary";
import {
    periodRange,
    shapeReport,
    type RawReport,
    type ReportPeriod,
} from "@/lib/finance/report";
import type { ExpenseLine } from "@/lib/finance/export";
import { createClient } from "@/lib/supabase/server";

/**
 * The report of a period: finance_report() sums the ledger in the
 * database, under the reader's RLS (finance.view). One source for the page, the print
 * page and the Excel file.
 */
export async function loadReport(period: ReportPeriod, locale: string) {
    const supabase = await createClient();
    const range = periodRange(period);
    const { data, error } = await supabase.rpc("finance_report", {
        p_from: range.from,
        p_to: range.to,
    });
    if (error) throw error;
    return shapeReport(data as unknown as RawReport, locale);
}

/**
 * Every expense of a period that is not voided, by date, with its fund, category and
 * money account named in the reader's language (spec US9: the file for the church).
 */
export async function loadExpenses(
    period: ReportPeriod,
    locale: string,
): Promise<ExpenseLine[]> {
    const supabase = await createClient();
    const range = periodRange(period);
    const end = new Date(`${range.to}T00:00:00Z`);
    end.setUTCMonth(end.getUTCMonth() + 1);
    const { data, error } = await supabase
        .from("finance_transactions")
        .select(
            "occurred_on, amount, description, funds(name_en, name_vi), finance_categories(name_en, name_vi), money_accounts(name)",
        )
        .eq("kind", "expense")
        .is("voided_at", null)
        .gte("occurred_on", range.from)
        .lt("occurred_on", end.toISOString().slice(0, 10))
        .order("occurred_on")
        .order("created_at");
    if (error) throw error;
    return data.map((r) => ({
        date: r.occurred_on,
        fund: r.funds ? fundName(r.funds, locale) : "",
        category: r.finance_categories
            ? fundName(r.finance_categories, locale)
            : null,
        account: r.money_accounts?.name ?? "",
        description: r.description ?? "",
        amount: Number(r.amount),
    }));
}
