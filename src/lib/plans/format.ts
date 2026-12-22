import { EVENT_TIME_ZONE } from "@/lib/events/time";

const tag = (locale: string) => (locale === "vi" ? "vi-VN" : "en-GB");

/** A date-time for a table: "20 Dec 2026, 09:00" in Vietnam time. */
export function formatPlanTime(iso: string, locale: string): string {
    return new Intl.DateTimeFormat(tag(locale), {
        timeZone: EVENT_TIME_ZONE,
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).format(new Date(iso));
}

/** A calendar day "yyyy-mm-dd" (no time zone) as "20 Dec 2026". */
export function formatDay(day: string, locale: string): string {
    return new Intl.DateTimeFormat(tag(locale), {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(new Date(`${day}T00:00:00Z`));
}

/** Whole days since 1 January of `year` for a moment, in Vietnam time (can be < 0 or >= 365). */
export function dayOfYear(iso: string, year: number): number {
    const vn = new Date(Date.parse(iso) + 7 * 3_600_000);
    return Math.floor(
        (Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) -
            Date.UTC(year, 0, 1)) /
            86_400_000,
    );
}

export const daysInYear = (year: number) =>
    (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;

/** A moment as a date only ("20 Dec 2026") in Vietnam time, for narrow tables. */
export function formatPlanDate(iso: string, locale: string): string {
    return new Intl.DateTimeFormat(tag(locale), {
        timeZone: EVENT_TIME_ZONE,
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(new Date(iso));
}

/**
 * The time slot of a program frame item: "09:30–10:00", with the day in front when the item
 * has one ("Wed 1/7 · 09:30–10:00"). Times come from Postgres as "hh:mm:ss".
 */
export function formatSlot(
    slotDate: string | null,
    startTime: string,
    endTime: string | null,
    locale: string,
): string {
    const time = formatSlotTime(startTime, endTime);
    return slotDate ? `${formatSlotDay(slotDate, locale)} · ${time}` : time;
}

/** The times of a program frame item: "09:30–10:00", or "09:30" with no end. */
export function formatSlotTime(startTime: string, endTime: string | null) {
    const hhmm = (v: string) => v.slice(0, 5);
    return endTime ? `${hhmm(startTime)}–${hhmm(endTime)}` : hhmm(startTime);
}

/** The day of a program frame item ("yyyy-mm-dd") as "Wed 1/7". */
export function formatSlotDay(slotDate: string, locale: string) {
    return new Intl.DateTimeFormat(tag(locale), {
        timeZone: "UTC",
        weekday: "short",
        day: "numeric",
        month: "numeric",
    }).format(new Date(`${slotDate}T12:00:00Z`));
}

/**
 * When a program runs, in Vietnam time: "20 Dec 2026, 19:30–21:30" for one day, else
 * "20 Dec 2026, 09:00 – 21 Dec 2026, 17:00".
 */
export function formatPlanRange(
    startsAt: string,
    endsAt: string,
    locale: string,
): string {
    const day = formatPlanDate(startsAt, locale);
    if (day !== formatPlanDate(endsAt, locale))
        return `${formatPlanTime(startsAt, locale)} – ${formatPlanTime(endsAt, locale)}`;
    const time = (iso: string) =>
        new Intl.DateTimeFormat(tag(locale), {
            timeZone: EVENT_TIME_ZONE,
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        }).format(new Date(iso));
    return `${day}, ${time(startsAt)}–${time(endsAt)}`;
}
