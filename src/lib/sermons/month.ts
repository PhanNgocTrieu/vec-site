import { EVENT_TIME_ZONE } from "@/lib/events/time";

/** "yyyy-mm-dd" of today in Vietnam. */
export const today = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: EVENT_TIME_ZONE }).format(
        new Date(),
    );

/** "yyyy-mm" of today in Vietnam. */
export const currentMonth = () => today().slice(0, 7);

export const isMonth = (v: string) => /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(v);

/** The month `by` months away from "yyyy-mm". */
export function addMonths(month: string, by: number): string {
    const [y, m] = month.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** The Sundays of a month, as "yyyy-mm-dd". */
export function sundaysOf(month: string): string[] {
    const [y, m] = month.split("-").map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Array.from(
        { length: days },
        (_, i) => new Date(Date.UTC(y, m - 1, i + 1)),
    )
        .filter((d) => d.getUTCDay() === 0)
        .map((d) => d.toISOString().slice(0, 10));
}
