import type { PersonValues } from "@/lib/validation/person";

/**
 * Columns of public.people the person form changes through a request (004 US11, plan
 * D20, D31): every field of the form except milestones, in form order. The same list is
 * enforced in the database (request_member_change); consent_on is decided from the
 * consent box and the record (personChangeValues).
 */
export const PERSON_FORM_COLUMNS = {
    fullName: "full_name",
    otherName: "other_name",
    gender: "gender",
    birthDate: "birth_date",
    phone: "phone",
    email: "email",
    address: "address",
    faith: "faith",
    activity: "activity",
    note: "note",
} as const;

/** Longest reason a reviewer gives when rejecting (checked in the database too). */
export const REASON_MAX = 500;

/**
 * What a stored request can change, in display order, with its label under
 * `Members.fields`: the person's fields, household and relation, a new household, and
 * (household requests) the household's name and address.
 */
export const CHANGE_LABELS = {
    full_name: "fullName",
    other_name: "otherName",
    gender: "gender",
    birth_date: "birthDate",
    phone: "phone",
    email: "email",
    address: "address",
    faith: "faith",
    activity: "activity",
    note: "note",
    consent_on: "consentOn",
    household_id: "household",
    household_relation: "householdRelation",
    new_household: "newHousehold",
    name: "householdName",
} as const;

export type ChangeKey = keyof typeof CHANGE_LABELS;

/** One stored change. Values are text, except a new household: { name, address }. */
export type NewHousehold = { name: string; address: string | null };
export type StoredChange = {
    old: string | null;
    new: string | NewHousehold | null;
};

/**
 * The person form's values as request_member_change expects them: column → text or
 * null. Consent keeps the date already recorded; ticking it for the first time records
 * today; unticking clears it.
 */
export function personChangeValues(
    v: PersonValues,
    consentOn: string | null,
    today: string,
): Record<string, string | null> {
    const values: Record<string, string | null> = {};
    for (const [field, column] of Object.entries(PERSON_FORM_COLUMNS)) {
        const value = v[field as keyof typeof PERSON_FORM_COLUMNS];
        values[column] = value === "" ? null : value;
    }
    values.consent_on = v.consent ? (consentOn ?? today) : null;
    return values;
}

/** Stored changes in display order, for display. Unknown keys are ignored. */
export function orderedChanges(
    changes: unknown,
): { key: ChangeKey; change: StoredChange }[] {
    if (!changes || typeof changes !== "object") return [];
    const stored = changes as Partial<Record<ChangeKey, StoredChange>>;
    return (Object.keys(CHANGE_LABELS) as ChangeKey[])
        .filter((key) => stored[key])
        .map((key) => ({ key, change: stored[key]! }));
}
