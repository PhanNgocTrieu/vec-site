import { z } from "zod";
import { TIME_ZONE } from "@/i18n/config";
import { ACTIVITIES, FAITHS, GENDERS } from "@/lib/members/filter";

// Limits match the checks on public.people (migration members_core).
export const FULL_NAME_MAX = 120;
export const OTHER_NAME_MAX = 120;
export const PHONE_MAX = 30;
export const EMAIL_MAX = 254;
export const ADDRESS_MAX = 300;
export const NOTE_MAX = 2000;
const MIN_BIRTH_DATE = "1900-01-02";

/** Today's date (YYYY-MM-DD) in Vietnam time, whatever the server's clock zone. */
export function todayIso(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(
        now,
    );
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
export const isRealDate = (v: string) =>
    isoDate.test(v) &&
    !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
    new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

/** Inactive activities suggest a milestone of this type (plan 4.3). */
export const MILESTONE_FOR_ACTIVITY = {
    moved_away: "moved_out",
    deceased: "died",
} as const;

/**
 * Basic details (004 US2), shared by the person form and member change requests (US11,
 * plan D20). Error messages are keys under `Members.errors` in messages/*.json.
 */
export const basicPersonFields = {
    fullName: z
        .string()
        .trim()
        .min(2, "fullNameRequired")
        .max(FULL_NAME_MAX, "tooLong"),
    otherName: z.string().trim().max(OTHER_NAME_MAX, "tooLong"),
    gender: z.enum(["", ...GENDERS]),
    birthDate: z
        .string()
        .trim()
        .refine(
            (v) =>
                v === "" ||
                (isRealDate(v) && v >= MIN_BIRTH_DATE && v <= todayIso()),
            "birthDateInvalid",
        ),
    phone: z
        .string()
        .trim()
        .max(PHONE_MAX, "tooLong")
        .refine(
            (v) =>
                v === "" ||
                (/^\+?[\d\s.()-]+$/.test(v) &&
                    v.replace(/\D/g, "").length >= 8),
            "phoneInvalid",
        ),
    email: z
        .string()
        .trim()
        .max(EMAIL_MAX, "tooLong")
        .refine(
            (v) => v === "" || z.email().safeParse(v).success,
            "emailInvalid",
        ),
    address: z.string().trim().max(ADDRESS_MAX, "tooLong"),
};

/**
 * The person form (add and edit, 004 US2), shared by the browser form and the server
 * action. Only the full name and faith are required.
 */
export const personSchema = z
    .object({
        ...basicPersonFields,
        // "" until chosen, so the form asks instead of guessing.
        faith: z.enum(["", ...FAITHS]).refine((v) => v !== "", "faithRequired"),
        activity: z.enum(ACTIVITIES),
        note: z.string().trim().max(NOTE_MAX, "tooLong"),
        /** The person agreed to give their details; ticked by default (spec US8). */
        consent: z.boolean(),
        /** When the activity becomes inactive: also add the matching milestone. */
        addMilestone: z.boolean(),
        milestoneOn: z.string().trim(),
    })
    .refine(
        (v) =>
            !v.addMilestone ||
            v.activity === "active" ||
            (isRealDate(v.milestoneOn) && v.milestoneOn <= todayIso()),
        { message: "milestoneDateInvalid", path: ["milestoneOn"] },
    );

export type PersonInput = z.input<typeof personSchema>;
export type PersonValues = z.output<typeof personSchema>;

export const emptyPerson = (): PersonInput => ({
    fullName: "",
    otherName: "",
    gender: "",
    birthDate: "",
    phone: "",
    email: "",
    address: "",
    faith: "",
    activity: "active",
    note: "",
    consent: true,
    addMilestone: true,
    milestoneOn: todayIso(),
});

/** Columns of public.people written by the form (consent_on is decided by the action). */
export const personColumns = (v: PersonValues) => ({
    full_name: v.fullName,
    other_name: v.otherName || null,
    gender: v.gender || null,
    birth_date: v.birthDate || null,
    phone: v.phone || null,
    email: v.email || null,
    address: v.address || null,
    faith: v.faith as (typeof FAITHS)[number],
    activity: v.activity,
    note: v.note || null,
});
