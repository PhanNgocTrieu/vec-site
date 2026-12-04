import { z } from "zod";

/**
 * The account form (my name and language), shared by the browser form and the server
 * action. Error messages are keys under `Account.errors` in messages/*.json.
 */
export const FULL_NAME_MAX = 120;

export const accountSchema = z.object({
    fullName: z
        .string()
        .trim()
        .min(1, "nameRequired")
        .max(FULL_NAME_MAX, "nameTooLong"),
    locale: z.enum(["en", "vi"]),
});

export type AccountInput = z.infer<typeof accountSchema>;
