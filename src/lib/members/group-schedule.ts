/**
 * Department meeting times (004 spec v1.6, plan D34): one weekly slot, and a warning
 * before someone joins a second department that meets at the same time.
 */

/** ISO weekday (1 = Monday … 7 = Sunday) and "HH:MM" times. */
export type MeetingTime = { weekday: number; start: string; end: string };

/** A department in the way of a new member's time. */
export type ScheduleConflict = {
    nameEn: string | null;
    nameVi: string | null;
    meeting: MeetingTime;
};

type MeetingColumns = {
    meeting_weekday: number | null;
    meeting_start: string | null;
    meeting_end: string | null;
};

/** "18:00:00" (Postgres time) → "18:00". */
export function hhmm(value: string): string {
    return value.slice(0, 5);
}

/** The meeting time of a group row, or null when it is not set. */
export function meetingOf(row: MeetingColumns): MeetingTime | null {
    if (
        row.meeting_weekday === null ||
        row.meeting_start === null ||
        row.meeting_end === null
    )
        return null;
    return {
        weekday: row.meeting_weekday,
        start: hhmm(row.meeting_start),
        end: hhmm(row.meeting_end),
    };
}

/** Rows of ministry_schedule_conflicts() as conflicts. */
export function conflictsOf(
    rows: (MeetingColumns & {
        name_en: string | null;
        name_vi: string | null;
    })[],
): ScheduleConflict[] {
    return rows.flatMap((r) => {
        const meeting = meetingOf(r);
        return meeting
            ? [{ nameEn: r.name_en, nameVi: r.name_vi, meeting }]
            : [];
    });
}
