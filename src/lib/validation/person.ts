import { z } from "zod";
import { TIME_ZONE } from "@/i18n/config";
import {
    ACTIVITIES,
    BAPTISMS,
    FAITHFULS,
    FAITHS,
    GENDERS,
    MARITAL_STATUSES,
} from "@/lib/members/filter";

// Limits match the checks on public.people (migration members_core).
export const FULL_NAME_MAX = 120;
export const OTHER_NAME_MAX = 120;
export const PHONE_MAX = 30;
export const EMAIL_MAX = 254;
export const ADDRESS_MAX = 300;
export const NOTE_MAX = 2000;
export const ETHNICITY_MAX = 60;
export const PLACE_MAX = 120;
export const STUDY_WORK_MAX = 160;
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

/** A date that may be left empty: a real day between 1900 and today. */
const optionalDate = z
    .string()
    .trim()
    .refine(
        (v) =>
            v === "" ||
            (isRealDate(v) && v >= MIN_BIRTH_DATE && v <= todayIso()),
        "dateInvalid",
    );

/**
 * Basic details, shared by the person form and the account page (each user's own
 * record). Error messages are keys under `Members.errors` in messages/*.json.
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
 * The person form (add and edit), shared by the browser form and the server
 * action. Only the full name and faith are required.
 */
export const personSchema = z.object({
    ...basicPersonFields,
    // "" until chosen, so the form asks instead of guessing.
    faith: z.enum(["", ...FAITHS]).refine((v) => v !== "", "faithRequired"),
    activity: z.enum(ACTIVITIES),
    note: z.string().trim().max(NOTE_MAX, "tooLong"),
    ethnicity: z.string().trim().max(ETHNICITY_MAX, "tooLong"),
    baptism: z.enum(["", ...BAPTISMS]),
    maritalStatus: z.enum(["", ...MARITAL_STATUSES]),
    marriedOn: optionalDate,
    village: z.string().trim().max(PLACE_MAX, "tooLong"),
    commune: z.string().trim().max(PLACE_MAX, "tooLong"),
    district: z.string().trim().max(PLACE_MAX, "tooLong"),
    province: z.string().trim().max(PLACE_MAX, "tooLong"),
    major: z.string().trim().max(STUDY_WORK_MAX, "tooLong"),
    school: z.string().trim().max(STUDY_WORK_MAX, "tooLong"),
    occupation: z.string().trim().max(STUDY_WORK_MAX, "tooLong"),
    joinedOn: optionalDate,
    formerChurch: z.string().trim().max(STUDY_WORK_MAX, "tooLong"),
    faithful: z.enum(["", ...FAITHFULS]),
    /** The person agreed to give their details; ticked by default (spec US8). */
    consent: z.boolean(),
});

/** What the member list edits in its popup; the rest stays on the edit page. */
export const quickPersonSchema = personSchema.pick({
    fullName: true,
    phone: true,
    email: true,
    faith: true,
    activity: true,
    faithful: true,
    consent: true,
});
export type QuickPersonInput = z.input<typeof quickPersonSchema>;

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
    ethnicity: "",
    baptism: "",
    maritalStatus: "",
    marriedOn: "",
    village: "",
    commune: "",
    district: "",
    province: "",
    major: "",
    school: "",
    occupation: "",
    joinedOn: "",
    formerChurch: "",
    faithful: "",
    consent: true,
});

/** Columns the popup of the list writes (consent_on is decided by the action). */
export const quickPersonColumns = (v: z.output<typeof quickPersonSchema>) => ({
    full_name: v.fullName,
    phone: v.phone || null,
    email: v.email || null,
    faith: v.faith as (typeof FAITHS)[number],
    activity: v.activity,
    faithful: v.faithful === "" ? null : v.faithful === "yes",
});

/** Columns of public.people written by the form (consent_on is decided by the action). */
export const personColumns = (v: PersonValues) => ({
    ...quickPersonColumns(v),
    other_name: v.otherName || null,
    gender: v.gender || null,
    birth_date: v.birthDate || null,
    address: v.address || null,
    note: v.note || null,
    ethnicity: v.ethnicity || null,
    baptism: v.baptism || null,
    marital_status: v.maritalStatus || null,
    married_on: v.marriedOn || null,
    village: v.village || null,
    commune: v.commune || null,
    district: v.district || null,
    province: v.province || null,
    major: v.major || null,
    school: v.school || null,
    occupation: v.occupation || null,
    joined_on: v.joinedOn || null,
    former_church: v.formerChurch || null,
});

export const MILESTONE_MAX = 300;

/** A milestone of a person: free text and an optional date (not in the future). */
export const milestoneSchema = z.object({
    content: z
        .string()
        .trim()
        .min(1, "contentRequired")
        .max(MILESTONE_MAX, "tooLong"),
    happenedOn: optionalDate,
});
export type MilestoneInput = z.input<typeof milestoneSchema>;
