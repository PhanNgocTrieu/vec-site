// Milestone dates (004 US4, plan 3.1): often only the year, or the month and year, is
// known. A partial date is stored as the first day of its year or month, with its
// precision; it is shown only as precisely as it is known.

export const PRECISIONS = ["year", "month", "day"] as const;
export type Precision = (typeof PRECISIONS)[number];

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The stored date and precision for what the user knows: a year, optionally a month,
 * optionally a day (a day needs a month). Null when the parts do not make a real date.
 */
export function milestoneDate(parts: {
    year: number;
    month?: number | null;
    day?: number | null;
}): { occurredOn: string; precision: Precision } | null {
    const { year, month, day } = parts;
    if (!Number.isInteger(year) || year < 1900 || year > 9999) return null;
    if (month == null) {
        if (day != null) return null;
        return { occurredOn: `${year}-01-01`, precision: "year" };
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) return null;
    if (day == null)
        return { occurredOn: `${year}-${pad(month)}-01`, precision: "month" };
    const date = new Date(Date.UTC(year, month - 1, day));
    if (!Number.isInteger(day) || date.getUTCDate() !== day) return null;
    return {
        occurredOn: `${year}-${pad(month)}-${pad(day)}`,
        precision: "day",
    };
}

/** The parts of a stored date, as far as its precision goes (to fill the edit form). */
export function milestoneParts(
    occurredOn: string,
    precision: Precision,
): { year: number; month: number | null; day: number | null } {
    const [y, m, d] = occurredOn.split("-").map(Number);
    return {
        year: y,
        month: precision === "year" ? null : m,
        day: precision === "day" ? d : null,
    };
}

/** "2015", "03/2015" or "17/05/2015": day before month, as dates are written in Vietnam. */
export function formatMilestoneDate(
    occurredOn: string,
    precision: Precision,
): string {
    const [y, m, d] = occurredOn.split("-");
    if (precision === "year") return y;
    if (precision === "month") return `${m}/${y}`;
    return `${d}/${m}/${y}`;
}
