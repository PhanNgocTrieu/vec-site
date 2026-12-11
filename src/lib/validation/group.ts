import { z } from "zod";

export const GROUP_NAME_MAX = 80;
export const GROUP_DESCRIPTION_MAX = 1000;

export const GROUP_KINDS = ["ministry", "small_group"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** Roles in a group, in the order members are listed (spec US5). */
export const GROUP_ROLES = ["lead", "deputy", "member"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

/**
 * A ministry or small group (004 US5), shared by the form and the server action. At
 * least one of the two names is needed. Error messages are keys under `Groups.errors`.
 */
/** ISO weekdays: 1 = Monday … 7 = Sunday (plan D34). */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

const time = z
    .string()
    .trim()
    .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "invalidTime");

export const groupSchema = z
    .object({
        kind: z.enum(GROUP_KINDS),
        nameEn: z.string().trim().max(GROUP_NAME_MAX, "tooLong"),
        nameVi: z.string().trim().max(GROUP_NAME_MAX, "tooLong"),
        description: z.string().trim().max(GROUP_DESCRIPTION_MAX, "tooLong"),
        // Departments only (004 v1.6, plan D34): all three or none. "" = not set.
        meetingWeekday: z.enum(["", ...WEEKDAYS.map(String)] as [
            string,
            ...string[],
        ]),
        meetingStart: time,
        meetingEnd: time,
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameVi"],
    })
    .refine(
        (v) =>
            v.kind !== "ministry" ||
            [v.meetingWeekday, v.meetingStart, v.meetingEnd].every(
                (x) => x === "",
            ) ||
            [v.meetingWeekday, v.meetingStart, v.meetingEnd].every(
                (x) => x !== "",
            ),
        { message: "meetingIncomplete", path: ["meetingWeekday"] },
    )
    .refine(
        (v) =>
            v.kind !== "ministry" ||
            v.meetingStart === "" ||
            v.meetingEnd === "" ||
            v.meetingEnd > v.meetingStart,
        { message: "meetingEndBeforeStart", path: ["meetingEnd"] },
    );

/** The meeting time columns for a group: none for cell groups or when not set. */
export function meetingColumns(v: z.output<typeof groupSchema>): {
    meeting_weekday: number | null;
    meeting_start: string | null;
    meeting_end: string | null;
} {
    const set = v.kind === "ministry" && v.meetingWeekday !== "";
    return {
        meeting_weekday: set ? Number(v.meetingWeekday) : null,
        meeting_start: set ? v.meetingStart : null,
        meeting_end: set ? v.meetingEnd : null,
    };
}

export type GroupInput = z.input<typeof groupSchema>;

export const groupRoleSchema = z.enum(GROUP_ROLES);
