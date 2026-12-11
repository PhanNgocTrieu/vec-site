// Finance reports (006 US9, plan D16): the period a report covers, read from the address,
// and the shape of finance_report() for the page, the print page and the Excel file. Pure,
// so it is unit tested; the database does the sums.

import { fundName } from "./summary";
import {
    monthOf,
    monthRange,
    quarterOf,
    quarterRange,
    yearRange,
    type MonthRange,
} from "./periods";

export type ReportPeriod =
    | { kind: "month"; year: number; month: number }
    | { kind: "quarter"; year: number; quarter: number }
    | { kind: "year"; year: number };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The period in the address: `?period=month&month=YYYY-MM`, `?period=quarter&year=&quarter=`
 * or `?period=year&year=`. Anything missing, malformed or after `today` falls back to the
 * current month (or quarter, or year).
 */
export function reportPeriod(params: Params, today: string): ReportPeriod {
    const now = monthOf(today);
    const kind = one(params.period);
    const year = Number(one(params.year));
    const validYear =
        Number.isInteger(year) && year >= 2000 && year <= now.year;

    if (kind === "year") {
        return { kind, year: validYear ? year : now.year };
    }
    if (kind === "quarter") {
        const quarter = Number(one(params.quarter));
        const current: ReportPeriod = {
            kind: "quarter",
            year: now.year,
            quarter: quarterOf(now.month),
        };
        if (!validYear || ![1, 2, 3, 4].includes(quarter)) return current;
        if (year === now.year && quarter > quarterOf(now.month)) return current;
        return { kind: "quarter", year, quarter };
    }
    const current = { kind: "month" as const, ...now };
    const text = one(params.month);
    if (!text || !/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) return current;
    const asked = monthOf(`${text}-01`);
    if (asked.year < 2000 || `${text}-01` > today) return current;
    return { kind: "month", ...asked };
}

export function periodRange(p: ReportPeriod): MonthRange {
    if (p.kind === "month") return monthRange(p.year, p.month);
    if (p.kind === "quarter") return quarterRange(p.year, p.quarter);
    return yearRange(p.year);
}

/** The search string of a period, without "?", for links to the page, print and export. */
export function periodQuery(p: ReportPeriod): string {
    if (p.kind === "month")
        return `period=month&month=${p.year}-${pad(p.month)}`;
    if (p.kind === "quarter")
        return `period=quarter&year=${p.year}&quarter=${p.quarter}`;
    return `period=year&year=${p.year}`;
}

/** A short key for file names: "2026-12", "2026-Q4", "2026". */
export function periodKey(p: ReportPeriod): string {
    if (p.kind === "month") return `${p.year}-${pad(p.month)}`;
    if (p.kind === "quarter") return `${p.year}-Q${p.quarter}`;
    return String(p.year);
}

/** The period before (step -1) or after (step 1) this one, of the same kind. */
export function shiftPeriod(p: ReportPeriod, step: 1 | -1): ReportPeriod {
    if (p.kind === "year") return { ...p, year: p.year + step };
    if (p.kind === "quarter") {
        const q = p.quarter + step;
        if (q < 1) return { ...p, year: p.year - 1, quarter: 4 };
        if (q > 4) return { ...p, year: p.year + 1, quarter: 1 };
        return { ...p, quarter: q };
    }
    const m = p.month + step;
    if (m < 1) return { ...p, year: p.year - 1, month: 12 };
    if (m > 12) return { ...p, year: p.year + 1, month: 1 };
    return { ...p, month: m };
}

/** True when the period ends after the month of `today`: there is nothing to see yet. */
export function isFuture(p: ReportPeriod, today: string): boolean {
    return periodRange(p).from > `${today.slice(0, 7)}-01`;
}

/** The same period turned into another kind, keeping the year (and month or quarter). */
export function switchKind(
    p: ReportPeriod,
    kind: ReportPeriod["kind"],
    today: string,
): ReportPeriod {
    const now = monthOf(today);
    const month =
        p.kind === "month"
            ? p.month
            : p.kind === "quarter"
              ? (p.quarter - 1) * 3 + 1
              : p.year === now.year
                ? now.month
                : 12;
    if (kind === "year") return { kind, year: p.year };
    if (kind === "quarter")
        return { kind, year: p.year, quarter: quarterOf(month) };
    return { kind, year: p.year, month };
}

// ---------------------------------------------------------------------------------------
// The shape of finance_report() (migration finance_reports)
// ---------------------------------------------------------------------------------------

type Names = { name_en: string | null; name_vi: string | null };

export type RawReport = {
    from: string;
    to: string;
    funds: (Names & {
        fund_id: string;
        archived: boolean;
        opening_balance: number;
        opening_entries: number;
        income: number;
        expense: number;
        transfer_in: number;
        transfer_out: number;
        closing_balance: number;
    })[];
    categories: (Names & {
        direction: "income" | "expense";
        category_id: string | null;
        total: number;
    })[];
    months: {
        month: string;
        fund_id: string;
        income: number;
        expense: number;
    }[];
    voided: {
        id: string;
        occurred_on: string;
        kind: string;
        fund_id: string;
        amount: number;
        description: string | null;
        void_reason: string | null;
    }[];
};

export type FundLine = {
    id: string;
    name: string;
    archived: boolean;
    opening: number;
    openingEntries: number;
    income: number;
    expense: number;
    transferIn: number;
    transferOut: number;
    closing: number;
};

export type CategoryLine = {
    id: string | null;
    name: string | null;
    total: number;
};
export type MonthLine = {
    month: string;
    income: number;
    expense: number;
    byFund: Map<string, { income: number; expense: number }>;
};

export type Report = {
    from: string;
    to: string;
    funds: FundLine[];
    total: Omit<FundLine, "id" | "name" | "archived">;
    income: CategoryLine[];
    expense: CategoryLine[];
    months: MonthLine[];
    voided: (RawReport["voided"][number] & { fundName: string })[];
    hasOpeningEntries: boolean;
    hasTransfers: boolean;
};

/**
 * Names in the reader's language, a total row, categories by direction (null name = no
 * category), every month of the period (also the ones without entries), and the fund of
 * each voided row.
 */
export function shapeReport(raw: RawReport, locale: string): Report {
    const funds: FundLine[] = raw.funds.map((f) => ({
        id: f.fund_id,
        name: fundName(f, locale),
        archived: f.archived,
        opening: Number(f.opening_balance),
        openingEntries: Number(f.opening_entries),
        income: Number(f.income),
        expense: Number(f.expense),
        transferIn: Number(f.transfer_in),
        transferOut: Number(f.transfer_out),
        closing: Number(f.closing_balance),
    }));
    const sum = (k: keyof Report["total"]) =>
        funds.reduce((s, f) => s + f[k], 0);
    const total = {
        opening: sum("opening"),
        openingEntries: sum("openingEntries"),
        income: sum("income"),
        expense: sum("expense"),
        transferIn: sum("transferIn"),
        transferOut: sum("transferOut"),
        closing: sum("closing"),
    };

    const category = (direction: "income" | "expense") =>
        raw.categories
            .filter((c) => c.direction === direction)
            .map((c) => ({
                id: c.category_id,
                name: c.category_id ? fundName(c, locale) : null,
                total: Number(c.total),
            }));

    const months: MonthLine[] = [];
    for (
        let m = raw.from.slice(0, 7);
        m <= raw.to.slice(0, 7);
        m = nextMonthKey(m)
    ) {
        const rows = raw.months.filter((r) => r.month.startsWith(m));
        months.push({
            month: `${m}-01`,
            income: rows.reduce((s, r) => s + Number(r.income), 0),
            expense: rows.reduce((s, r) => s + Number(r.expense), 0),
            byFund: new Map(
                rows.map((r) => [
                    r.fund_id,
                    { income: Number(r.income), expense: Number(r.expense) },
                ]),
            ),
        });
    }

    const nameOf = new Map(funds.map((f) => [f.id, f.name]));
    return {
        from: raw.from,
        to: raw.to,
        funds,
        total,
        income: category("income"),
        expense: category("expense"),
        months,
        voided: raw.voided.map((v) => ({
            ...v,
            amount: Number(v.amount),
            fundName: nameOf.get(v.fund_id) ?? "",
        })),
        hasOpeningEntries: total.openingEntries !== 0,
        hasTransfers: total.transferIn !== 0 || total.transferOut !== 0,
    };
}

function nextMonthKey(m: string): string {
    const [y, mo] = m.split("-").map(Number);
    return mo === 12 ? `${y + 1}-01` : `${y}-${pad(mo + 1)}`;
}

/**
 * The height of each month's bars as a share (0–100) of the largest month, for the year
 * chart (plan D16: bars in HTML/CSS). A month with no money is 0.
 */
export function barHeights(months: MonthLine[]) {
    const max = Math.max(0, ...months.flatMap((m) => [m.income, m.expense]));
    const share = (n: number) => (max === 0 ? 0 : Math.round((n / max) * 100));
    return months.map((m) => ({
        month: m.month,
        income: share(m.income),
        expense: share(m.expense),
    }));
}
