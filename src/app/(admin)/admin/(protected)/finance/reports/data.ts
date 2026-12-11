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
 * The report of a period (006 US9, plan D16): finance_report() sums the ledger in the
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

export type MonthNotes = {
    closed: { at: string; by: string | null } | null;
    events: {
        id: string;
        action: string;
        reason: string | null;
        at: string;
        by: string | null;
    }[];
    comments: {
        id: string;
        body: string;
        createdAt: string;
        edited: boolean;
        authorName: string | null;
        mine: boolean;
    }[];
    reviews: { id: string; at: string; name: string | null; mine: boolean }[];
    canComment: boolean;
};

/**
 * What the monthly report adds (spec US8, US10): whether the month is closed and when it
 * was reopened (with the reason), the comments and who checked it. Names come from
 * finance_actor_names(): profiles are not readable here.
 */
export async function loadMonthNotes(
    month: string,
    userId: string,
): Promise<MonthNotes> {
    const supabase = await createClient();
    const [period, events, comments, reviews, canComment] = await Promise.all([
        supabase
            .from("accounting_periods")
            .select("closed_at, closed_by")
            .eq("month", month)
            .maybeSingle(),
        supabase
            .from("accounting_period_events")
            .select("id, action, reason, actor_id, at")
            .eq("month", month)
            .order("at"),
        supabase
            .from("finance_report_comments")
            .select("id, body, author_id, created_at, edited_at")
            .eq("month", month)
            .order("created_at"),
        supabase
            .from("finance_report_reviews")
            .select("id, reviewer_id, reviewed_at")
            .eq("month", month)
            .order("reviewed_at"),
        supabase.rpc("can_comment_finance"),
    ]);
    for (const r of [period, events, comments, reviews, canComment])
        if (r.error) throw r.error;

    const ids = [
        ...new Set(
            [
                period.data?.closed_by,
                ...(events.data ?? []).map((e) => e.actor_id),
                ...(comments.data ?? []).map((c) => c.author_id),
                ...(reviews.data ?? []).map((r) => r.reviewer_id),
            ].filter((v): v is string => !!v),
        ),
    ];
    const names = ids.length
        ? await supabase.rpc("finance_actor_names", { p_ids: ids })
        : { data: [], error: null };
    if (names.error) throw names.error;
    const nameOf = new Map((names.data ?? []).map((n) => [n.id, n.full_name]));
    const name = (id: string | null | undefined) =>
        (id && nameOf.get(id)) || null;

    return {
        closed: period.data?.closed_at
            ? { at: period.data.closed_at, by: name(period.data.closed_by) }
            : null,
        events: (events.data ?? []).map((e) => ({
            id: e.id,
            action: e.action,
            reason: e.reason,
            at: e.at,
            by: name(e.actor_id),
        })),
        comments: (comments.data ?? []).map((c) => ({
            id: c.id,
            body: c.body,
            createdAt: c.created_at,
            edited: c.edited_at !== null,
            authorName: name(c.author_id),
            mine: c.author_id === userId,
        })),
        reviews: (reviews.data ?? []).map((r) => ({
            id: r.id,
            at: r.reviewed_at,
            name: name(r.reviewer_id),
            mine: r.reviewer_id === userId,
        })),
        canComment: canComment.data === true,
    };
}
