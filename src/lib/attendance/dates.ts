/**
 * Attendance dates (005 plan D5). Days are "YYYY-MM-DD" strings in Vietnam time; the
 * database decides with the same rules (attendance_open()), these only shape the page.
 */

export const ATTENDANCE_TIME_ZONE = "Asia/Ho_Chi_Minh";
/** A meeting can be changed up to this many days after it (spec US1). */
export const EDIT_WINDOW_DAYS = 7;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar day written "YYYY-MM-DD". */
export function isDay(value: unknown): value is string {
    if (typeof value !== "string" || !DAY.test(value)) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Today in Vietnam. */
export function vietnamToday(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: ATTENDANCE_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
}

export function addDays(day: string, days: number): string {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

/** Monday 1 … Sunday 7, as Postgres isodow. */
export function isoWeekday(day: string): number {
    const w = new Date(`${day}T00:00:00Z`).getUTCDay();
    return w === 0 ? 7 : w;
}

export const isSunday = (day: string) => isoWeekday(day) === 7;

/** The Sunday on or before this day. */
export function sundayOnOrBefore(day: string): string {
    return addDays(day, -(isoWeekday(day) % 7));
}

export type EditState = "open" | "tooOld" | "beforeStart" | "future";

/** Whether a meeting on `day` can still be marked, and if not, why. */
export function editState(
    day: string,
    today: string,
    startDate: string,
): EditState {
    if (day > today) return "future";
    if (day < startDate) return "beforeStart";
    if (day < addDays(today, -EDIT_WINDOW_DAYS)) return "tooOld";
    return "open";
}
