/** Group meeting times (departments and cell groups): one weekly slot. */

/** ISO weekday (1 = Monday … 7 = Sunday) and "HH:MM" times. */
export type MeetingTime = { weekday: number; start: string; end: string };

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
