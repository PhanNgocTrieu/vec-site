import { z } from "zod";
import { basicPersonFields } from "@/lib/validation/person";

/**
 * My details (004 US14, plan D29): the basic fields of my own person record that I edit
 * without approval. Same rules as the person form; messages under `Members.errors`.
 */
export const myDetailsSchema = z.object(basicPersonFields);
export type MyDetailsInput = z.input<typeof myDetailsSchema>;
export type MyDetailsValues = z.output<typeof myDetailsSchema>;

/** Form field → column of public.people (update_my_person accepts exactly these). */
export const MY_DETAILS_COLUMNS = {
    fullName: "full_name",
    otherName: "other_name",
    gender: "gender",
    birthDate: "birth_date",
    phone: "phone",
    email: "email",
    address: "address",
} as const satisfies Record<keyof MyDetailsValues, string>;

/** The form's values as update_my_person expects them: column → text or null. */
export function myDetailsValues(
    v: MyDetailsValues,
): Record<string, string | null> {
    const values: Record<string, string | null> = {};
    for (const [field, column] of Object.entries(MY_DETAILS_COLUMNS)) {
        const value = v[field as keyof MyDetailsValues];
        values[column] = value === "" ? null : value;
    }
    return values;
}
