// Report periods (006 US9, plan D16): a month, a quarter or a year is a range of whole
// months, given as the first day of the first and of the last month ("YYYY-MM-01").

export type MonthRange = { from: string; to: string };

const pad = (n: number) => String(n).padStart(2, "0");
const firstDay = (year: number, month: number) => `${year}-${pad(month)}-01`;

/** The year and month (1–12) of a "YYYY-MM-DD" date. */
export function monthOf(date: string): { year: number; month: number } {
    const [y, m] = date.split("-").map(Number);
    return { year: y, month: m };
}

/** 1–4. */
export function quarterOf(month: number): number {
    return Math.floor((month - 1) / 3) + 1;
}

export function monthRange(year: number, month: number): MonthRange {
    return { from: firstDay(year, month), to: firstDay(year, month) };
}

export function quarterRange(year: number, quarter: number): MonthRange {
    const first = (quarter - 1) * 3 + 1;
    return { from: firstDay(year, first), to: firstDay(year, first + 2) };
}

export function yearRange(year: number): MonthRange {
    return { from: firstDay(year, 1), to: firstDay(year, 12) };
}

/** Today in Vietnam, where the church is, as "YYYY-MM-DD". */
export function todayInVietnam(now = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(now);
}

/** A year from a search parameter, or the fallback when missing or out of range. */
export function yearParam(
    value: string | string[] | undefined,
    fallback: number,
) {
    const n = Number(Array.isArray(value) ? value[0] : value);
    return Number.isInteger(n) && n >= 2000 && n <= 2200 ? n : fallback;
}
