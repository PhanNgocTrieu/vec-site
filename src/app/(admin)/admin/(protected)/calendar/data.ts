import "server-only";
import { can, type ActiveUser } from "@/lib/auth/permissions";
import { EVENT_TIME_ZONE } from "@/lib/events/time";
import { meetingOf } from "@/lib/members/group-schedule";
import { createClient } from "@/lib/supabase/server";

// Calendar (spec 3.1b, decisions 23 and 32): the plans of a month and the weekly meeting times of
// departments and cell groups, read as the user (plans.view, groups.view). View only:
// each item opens the page where it is edited.

export type CalendarKind = "plan" | "ministry" | "small_group";

export type CalendarItem = {
    key: string;
    kind: CalendarKind;
    title: string;
    /** "YYYY-MM-DD", Vietnam time. */
    date: string;
    /** "HH:MM", Vietnam time. */
    start: string;
    end: string | null;
    location: string | null;
    href: string;
    /** A day inside a longer plan: no time of its own. */
    allDay?: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** The month asked for in `?month=YYYY-MM`, or the current one (Vietnam time). */
export function calendarMonth(
    value: string | string[] | undefined,
    today: string,
): { year: number; month: number } {
    const text = Array.isArray(value) ? value[0] : value;
    const m = text?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    const year = m ? Number(m[1]) : Number(today.slice(0, 4));
    if (m && year >= 2000 && year <= 2200) return { year, month: Number(m[2]) };
    return {
        year: Number(today.slice(0, 4)),
        month: Number(today.slice(5, 7)),
    };
}

export function monthKey(year: number, month: number): string {
    return `${year}-${pad(month)}`;
}

/** The month before (-1) or after (1). */
export function shiftMonth(year: number, month: number, step: 1 | -1) {
    const m = month + step;
    if (m < 1) return { year: year - 1, month: 12 };
    if (m > 12) return { year: year + 1, month: 1 };
    return { year, month: m };
}

/** Every day of the month as "YYYY-MM-DD". */
export function daysOf(year: number, month: number): string[] {
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return Array.from(
        { length: count },
        (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`,
    );
}

/** ISO weekday (1 = Monday … 7 = Sunday) of a "YYYY-MM-DD" date. */
export function weekdayOf(date: string): number {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return day === 0 ? 7 : day;
}

/** Date and "HH:MM" of a moment, in Vietnam time. */
function vietnamParts(iso: string): { date: string; time: string } {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: EVENT_TIME_ZONE,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        })
            .formatToParts(new Date(iso))
            .map((p) => [p.type, p.value]),
    );
    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        time: `${parts.hour}:${parts.minute}`,
    };
}

const named = (row: { en: string | null; vi: string | null }, locale: string) =>
    (locale === "vi" ? row.vi || row.en : row.en || row.vi) ?? "";

/**
 * The items of one month, by date and time: events that are not cancelled (an event over
 * several days shows on its first day), and the meeting of each department and cell group
 * that is in use, on every matching weekday.
 */
export async function loadCalendar(
    user: ActiveUser,
    year: number,
    month: number,
    locale: string,
): Promise<CalendarItem[]> {
    const supabase = await createClient();
    const days = daysOf(year, month);
    const next = shiftMonth(year, month, 1);
    // Vietnam is UTC+7 all year.
    const from = new Date(`${days[0]}T00:00:00+07:00`).toISOString();
    const to = new Date(
        `${monthKey(next.year, next.month)}-01T00:00:00+07:00`,
    ).toISOString();

    const [events, groups] = await Promise.all([
        can(user, "plans.view")
            ? supabase
                  .from("plans")
                  .select(
                      "id, title_en, title_vi, starts_at, ends_at, location",
                  )
                  .lt("starts_at", to)
                  .gte("ends_at", from)
                  .order("starts_at")
            : null,
        can(user, "groups.view")
            ? supabase
                  .from("groups")
                  .select(
                      "id, kind, name_en, name_vi, meeting_weekday, meeting_start, meeting_end",
                  )
                  .is("archived_at", null)
                  .not("meeting_weekday", "is", null)
            : null,
    ]);
    if (events?.error) throw events.error;
    if (groups?.error) throw groups.error;

    const items: CalendarItem[] = [];
    // A plan shows on every day of the month it covers; its first day has the start time.
    for (const e of events?.data ?? []) {
        const start = vietnamParts(e.starts_at);
        const end = vietnamParts(e.ends_at);
        for (const date of days) {
            if (date < start.date || date > end.date) continue;
            const first = date === start.date;
            const last = date === end.date;
            items.push({
                key: `plan-${e.id}-${date}`,
                kind: "plan",
                title: named({ en: e.title_en, vi: e.title_vi }, locale),
                date,
                start: first ? start.time : "00:00",
                end: last && first ? end.time : null,
                allDay: !first,
                location: e.location,
                href: `/admin/plans/${e.id}`,
            });
        }
    }
    for (const g of groups?.data ?? []) {
        const meeting = meetingOf(g);
        if (!meeting) continue;
        for (const date of days) {
            if (weekdayOf(date) !== meeting.weekday) continue;
            items.push({
                key: `group-${g.id}-${date}`,
                kind: g.kind === "ministry" ? "ministry" : "small_group",
                title: named({ en: g.name_en, vi: g.name_vi }, locale),
                date,
                start: meeting.start,
                end: meeting.end,
                location: null,
                href: `/admin/groups/${g.id}`,
            });
        }
    }
    return items.sort(
        (a, b) =>
            a.date.localeCompare(b.date) ||
            a.start.localeCompare(b.start) ||
            a.title.localeCompare(b.title, locale),
    );
}
