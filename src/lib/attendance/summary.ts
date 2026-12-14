// Yearly attendance totals (005 US5, plan D3): pure helpers shared by the page and the
// Excel file. The database works the numbers out (attendance_year_summary()); a year
// that ends before the attendance start date has none, shown as "-".

export type SummaryGroup = {
    id: string;
    nameEn: string | null;
    nameVi: string | null;
};

export type SummaryRow = {
    personId: string;
    name: string;
    groups: string[];
    present: number | null;
    absent: number | null;
};

export type SundayTotals = {
    services: number | null;
    headCount: number | null;
    newcomers: number | null;
};

/** A count, or "-" when there is no data for the year. */
export const countText = (n: number | null) => (n === null ? "-" : String(n));

const groupName = (g: SummaryGroup, locale: string) =>
    (locale === "vi" ? g.nameVi || g.nameEn : g.nameEn || g.nameVi) ?? "";

/** The rows of attendance_year_summary(), with group names in the reader's language. */
export function summaryRows(
    data: {
        person_id: string;
        full_name: string;
        groups: unknown;
        present: number | null;
        absent: number | null;
    }[],
    locale: string,
): SummaryRow[] {
    return data.map((r) => ({
        personId: r.person_id,
        name: r.full_name,
        groups: (Array.isArray(r.groups)
            ? (r.groups as SummaryGroup[])
            : []
        ).map((g) => groupName(g, locale)),
        present: r.present,
        absent: r.absent,
    }));
}

/**
 * The years offered: from the year before the start date (or two years back, whichever
 * is later) up to this year, newest first. A year before the start date shows "-".
 */
export function yearChoices(today: string, startDate: string): number[] {
    const thisYear = Number(today.slice(0, 4));
    const startYear = Number(startDate.slice(0, 4));
    const from = Math.min(thisYear, Math.max(startYear - 1, thisYear - 2));
    const to = Math.max(thisYear, startYear);
    const years: number[] = [];
    for (let y = to; y >= from; y--) years.push(y);
    return years;
}
