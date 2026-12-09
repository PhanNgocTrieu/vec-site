import { z } from "zod";
import { basicPersonFields } from "@/lib/validation/person";

/**
 * Fields a group lead may ask to change (004 US11, plan D20), in form order, with the
 * column of public.people each one maps to. The same list is enforced in the database
 * (request_member_change).
 */
export const CHANGE_FIELDS = {
    fullName: "full_name",
    otherName: "other_name",
    gender: "gender",
    birthDate: "birth_date",
    phone: "phone",
    email: "email",
    address: "address",
} as const;

/** Longest reason a reviewer gives when rejecting (checked in the database too). */
export const REASON_MAX = 500;

export type ChangeField = keyof typeof CHANGE_FIELDS;
export type ChangeColumn = (typeof CHANGE_FIELDS)[ChangeField];

/** The change request form, shared by the browser and the server action. */
export const memberChangeSchema = z.object(basicPersonFields);

export type MemberChangeInput = z.input<typeof memberChangeSchema>;
export type MemberChangeValues = z.output<typeof memberChangeSchema>;

/** One stored change: { old, new } per column (see the migration). */
export type StoredChange = { old: string | null; new: string | null };
export type StoredChanges = Partial<Record<ChangeColumn, StoredChange>>;

/** The form values as the database function expects them: column → text or null. */
export function changeValues(
    v: MemberChangeValues,
): Record<ChangeColumn, string | null> {
    return Object.fromEntries(
        (Object.keys(CHANGE_FIELDS) as ChangeField[]).map((field) => [
            CHANGE_FIELDS[field],
            v[field] === "" ? null : v[field],
        ]),
    ) as Record<ChangeColumn, string | null>;
}

/** Stored changes in form order, for display. Unknown keys are ignored. */
export function orderedChanges(
    changes: unknown,
): { field: ChangeField; change: StoredChange }[] {
    if (!changes || typeof changes !== "object") return [];
    const stored = changes as StoredChanges;
    return (Object.keys(CHANGE_FIELDS) as ChangeField[])
        .filter((field) => stored[CHANGE_FIELDS[field]])
        .map((field) => ({ field, change: stored[CHANGE_FIELDS[field]]! }));
}
