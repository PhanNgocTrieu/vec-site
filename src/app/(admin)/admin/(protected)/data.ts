import "server-only";
import { can, type ActiveUser } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import { fundName, type SummaryRow } from "@/lib/finance/summary";
import type { TaskStatus } from "@/lib/plans/progress";
import { createClient } from "@/lib/supabase/server";
import { picChoices, planStatuses } from "./plans/data";

// The dashboard (spec-structure.md 3.1). Every figure is read as the signed-in user, so
// each one follows the same RLS as its own page; a part the user may not see is null and
// left out of the page.

type Supabase = Awaited<ReturnType<typeof createClient>>;
type CountQuery = PromiseLike<{
    count: number | null;
    error: { code?: string } | null;
}>;

/** A count, or null when it failed: the card is then left out, the page still shows. */
async function count(label: string, query: CountQuery): Promise<number | null> {
    const { count: n, error } = await query;
    if (error) {
        console.error(`Dashboard ${label} count failed:`, error.code);
        return null;
    }
    return n;
}

const DAY = 24 * 60 * 60 * 1000;

export type Stats = {
    members: number | null;
    departments: number | null;
    cellGroups: number | null;
    upcomingEvents: number | null;
};

/** Members, departments, cell groups and plans running in the next 30 days. */
export async function loadStats(
    supabase: Supabase,
    user: ActiveUser,
    now: Date,
): Promise<Stats> {
    const groups = (kind: "ministry" | "small_group") =>
        count(
            kind,
            supabase
                .from("groups")
                .select("id", { count: "exact", head: true })
                .eq("kind", kind)
                .is("archived_at", null),
        );
    const [members, departments, cellGroups, upcomingEvents] =
        await Promise.all([
            can(user, "members.view")
                ? count(
                      "members",
                      supabase
                          .from("people")
                          .select("id", { count: "exact", head: true })
                          .eq("activity", "active"),
                  )
                : null,
            can(user, "groups.view") ? groups("ministry") : null,
            can(user, "groups.view") ? groups("small_group") : null,
            can(user, "plans.view")
                ? count(
                      "plans",
                      supabase
                          .from("plans")
                          .select("id", { count: "exact", head: true })
                          .gte("ends_at", now.toISOString())
                          .lt(
                              "starts_at",
                              new Date(now.getTime() + 30 * DAY).toISOString(),
                          ),
                  )
                : null,
        ]);
    return { members, departments, cellGroups, upcomingEvents };
}

export type UpcomingPlan = {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    pic: string | null;
    status: TaskStatus;
    progress: number | null;
};

/**
 * Plans running now or starting within two months (spec decision 39), soonest first, with
 * their derived status. Tasks are not listed.
 */
export async function loadUpcomingPlans(
    supabase: Supabase,
    user: ActiveUser,
    now: Date,
): Promise<UpcomingPlan[] | null> {
    if (!can(user, "plans.view")) return null;
    const { data, error } = await supabase
        .from("plans")
        .select("id, title, starts_at, ends_at, pic_id")
        .gte("ends_at", now.toISOString())
        .lt("starts_at", new Date(now.getTime() + 61 * DAY).toISOString())
        .order("starts_at")
        .order("ends_at")
        .limit(100);
    if (error) {
        console.error("Dashboard plans failed:", error.code);
        return null;
    }
    try {
        const [statuses, pics] = await Promise.all([
            planStatuses(
                supabase,
                data.map((p) => p.id),
            ),
            picChoices(supabase),
        ]);
        const picName = new Map(pics.map((p) => [p.value, p.label]));
        return data.map((p) => ({
            id: p.id,
            title: p.title,
            startsAt: p.starts_at,
            endsAt: p.ends_at,
            pic: p.pic_id ? (picName.get(p.pic_id) ?? null) : null,
            status: statuses.get(p.id)?.status ?? "todo",
            progress: statuses.get(p.id)?.progress ?? null,
        }));
    } catch (e) {
        console.error(
            "Dashboard plan status failed:",
            (e as { code?: string }).code,
        );
        return null;
    }
}

export type PendingInvoices = {
    total: number;
    latest: {
        id: string;
        purpose: string;
        amount: number;
        createdAt: string;
    }[];
};

/** Invoices waiting for a decision: how many, and the oldest few (first come, first). */
export async function loadPendingInvoices(
    supabase: Supabase,
): Promise<PendingInvoices | null> {
    const {
        data,
        count: total,
        error,
    } = await supabase
        .from("expense_requests")
        .select("id, purpose, amount_estimate, created_at", { count: "exact" })
        .eq("status", "pending")
        .order("created_at")
        .limit(5);
    if (error) {
        console.error("Dashboard invoices failed:", error.code);
        return null;
    }
    return {
        total: total ?? data.length,
        latest: data.map((r) => ({
            id: r.id,
            purpose: r.purpose,
            amount: r.amount_estimate,
            createdAt: r.created_at,
        })),
    };
}

export type FundMonth = { month: string; income: number; expense: number };
export type FundFigures = {
    id: string;
    name: string;
    balance: number;
    /** The last 6 months, oldest first; the last one is the current month. */
    months: FundMonth[];
};

/** "YYYY-MM-01" of the month `back` months before the one of `today`. */
function monthStart(today: string, back: number): string {
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7)) - 1 - back;
    const d = new Date(Date.UTC(year, month, 1));
    return d.toISOString().slice(0, 10);
}

/**
 * Balance of each fund today and its income and expense over the last 6 months, from
 * finance_summary() (finance.view; totals only, no entry details).
 */
export async function loadFunds(
    supabase: Supabase,
    user: ActiveUser,
    locale: string,
): Promise<FundFigures[] | null> {
    if (!can(user, "finance.view")) return null;
    const today = todayInVietnam();
    const months = Array.from({ length: 6 }, (_, i) =>
        monthStart(today, 5 - i),
    );
    const years = [...new Set(months.map((m) => Number(m.slice(0, 4))))];

    const results = await Promise.all(
        years.map((year) => supabase.rpc("finance_summary", { p_year: year })),
    );
    const rows: SummaryRow[] = [];
    for (const { data, error } of results) {
        if (error) {
            console.error("Dashboard funds failed:", error.code);
            return null;
        }
        rows.push(...data);
    }

    const current = months[months.length - 1];
    const funds = new Map<string, FundFigures>();
    for (const r of rows) {
        if (!months.includes(r.month)) continue;
        const f = funds.get(r.fund_id) ?? {
            id: r.fund_id,
            name: fundName(r, locale),
            balance: 0,
            months: months.map((month) => ({ month, income: 0, expense: 0 })),
        };
        const m = f.months.find((x) => x.month === r.month)!;
        m.income = r.income;
        m.expense = r.expense;
        if (r.month === current) f.balance = r.closing_balance;
        funds.set(r.fund_id, f);
    }
    return [...funds.values()];
}
