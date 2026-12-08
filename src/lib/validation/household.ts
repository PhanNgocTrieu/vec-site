import { z } from "zod";

export const HOUSEHOLD_NAME_MAX = 120;
export const HOUSEHOLD_ADDRESS_MAX = 300;

/** Relations inside a household, in the order they are listed (spec US3). */
export const RELATIONS = [
    "head",
    "spouse",
    "child",
    "parent",
    "other",
] as const;
export type Relation = (typeof RELATIONS)[number];

/**
 * A household's name and shared address (004 US3), shared by the form and the server
 * action. Error messages are keys under `Households.errors` in messages/*.json.
 */
export const householdSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, "nameRequired")
        .max(HOUSEHOLD_NAME_MAX, "tooLong"),
    address: z.string().trim().max(HOUSEHOLD_ADDRESS_MAX, "tooLong"),
});

export type HouseholdInput = z.input<typeof householdSchema>;

export const relationSchema = z.enum(RELATIONS);
