// The totals page (006 US9, plan D6): shapes the rows of finance_summary(year) for display.
// Pure, so it is unit tested.

export type SummaryRow = {
    month: string;
    fund_id: string;
    name_en: string | null;
    name_vi: string | null;
    income: number;
    expense: number;
    closing_balance: number;
};

export type Totals = { income: number; expense: number; balance: number };
export type FundTotals = Totals & { id: string; name: string };
export type PeriodTotals = Totals & { month: string };
export type QuarterTotals = Totals & {
    quarter: number;
    months: PeriodTotals[];
};

/** A fund's name in the reader's language, falling back to the other one. */
export function fundName(
    row: { name_en: string | null; name_vi: string | null },
    locale: string,
): string {
    return (
        (locale === "vi"
            ? row.name_vi || row.name_en
            : row.name_en || row.name_vi) ?? ""
    );
}

/**
 * Totals of a year up to `lastMonth` ("YYYY-MM-01": the current month for this year,
 * December for past years). `fundId` narrows the months to one fund; the fund list always
 * shows every fund. Balances are at the end of the last month shown.
 */
export function summarize(
    rows: SummaryRow[],
    lastMonth: string,
    locale: string,
    fundId?: string,
): {
    funds: FundTotals[];
    total: Totals;
    quarters: QuarterTotals[];
} {
    const shown = rows.filter((r) => r.month <= lastMonth);

    const funds = new Map<string, FundTotals>();
    for (const r of shown) {
        const f = funds.get(r.fund_id) ?? {
            id: r.fund_id,
            name: fundName(r, locale),
            income: 0,
            expense: 0,
            balance: 0,
        };
        f.income += r.income;
        f.expense += r.expense;
        if (r.month === lastMonth) f.balance = r.closing_balance;
        funds.set(r.fund_id, f);
    }
    const fundList = [...funds.values()];

    const months = new Map<string, PeriodTotals>();
    for (const r of shown) {
        if (fundId && r.fund_id !== fundId) continue;
        const m = months.get(r.month) ?? {
            month: r.month,
            income: 0,
            expense: 0,
            balance: 0,
        };
        m.income += r.income;
        m.expense += r.expense;
        m.balance += r.closing_balance;
        months.set(r.month, m);
    }

    const quarters: QuarterTotals[] = [];
    for (const m of [...months.values()].sort((a, b) =>
        a.month.localeCompare(b.month),
    )) {
        const quarter = Math.floor((Number(m.month.slice(5, 7)) - 1) / 3) + 1;
        let q = quarters.find((x) => x.quarter === quarter);
        if (!q) {
            q = { quarter, income: 0, expense: 0, balance: 0, months: [] };
            quarters.push(q);
        }
        q.months.push(m);
        q.income += m.income;
        q.expense += m.expense;
        q.balance = m.balance;
    }

    return {
        funds: fundList,
        total: {
            income: fundList.reduce((s, f) => s + f.income, 0),
            expense: fundList.reduce((s, f) => s + f.expense, 0),
            balance: fundList.reduce((s, f) => s + f.balance, 0),
        },
        quarters,
    };
}
