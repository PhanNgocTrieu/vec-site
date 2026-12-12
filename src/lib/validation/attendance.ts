import { z } from "zod";
import { isDay } from "@/lib/attendance/dates";

/** The three kinds of meeting (005 spec, "Loại điểm danh"). */
export const MEETING_KINDS = ["sunday", "small_group", "ministry"] as const;
export type MeetingKind = (typeof MEETING_KINDS)[number];

export const meetingKind = z.enum(MEETING_KINDS);
export const attendanceDay = z.string().refine(isDay);

/** One roll: a kind of meeting, the group whose roll it is, a day. */
export const rollRef = z.object({
    kind: meetingKind,
    groupId: z.uuid(),
    date: attendanceDay,
});
export type RollRef = z.infer<typeof rollRef>;

/** The kinds of group a lead takes each kind of roll for: a Sunday roll is per cell group. */
export const groupKindOf = (kind: MeetingKind) =>
    kind === "ministry" ? "ministry" : "small_group";

export const NEWCOMER_NAME_MAX = 120;
export const NEWCOMER_NOTE_MAX = 1000;

const newcomerFields = z.object({
    fullName: z
        .string()
        .trim()
        .min(2, "nameRequired")
        .max(NEWCOMER_NAME_MAX, "nameTooLong"),
    phone: z.string().trim().max(30, "phoneTooLong"),
    email: z
        .string()
        .trim()
        .refine(
            (v) => v === "" || z.email().safeParse(v).success,
            "emailInvalid",
        ),
    note: z.string().trim().max(NEWCOMER_NOTE_MAX, "noteTooLong"),
});
const hasContact = (v: { phone: string; email: string }) =>
    v.phone !== "" || v.email !== "";

/**
 * A newcomer the Secretary records (005 US2, plan D8). Kept only with their consent;
 * a phone or an email is needed to keep in touch.
 */
export const newcomerSchema = newcomerFields
    .extend({ consent: z.literal(true, { error: "consentRequired" }) })
    .refine(hasContact, { message: "contactRequired", path: ["phone"] });
/** The Secretary corrects what was recorded (spec v0.9 US2, plan D19). */
export const newcomerEditSchema = newcomerFields.refine(hasContact, {
    message: "contactRequired",
    path: ["phone"],
});
export type NewcomerEditInput = z.input<typeof newcomerEditSchema>;
export type NewcomerInput = z.input<typeof newcomerSchema>;

/** The Secretary's Sunday counts (D7). */
export const sundayCountSchema = z.object({
    headCount: z.number().int().min(0).max(5000).nullable(),
    anonymousNewcomers: z.number().int().min(0).max(5000),
});
