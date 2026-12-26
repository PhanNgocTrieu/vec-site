import { z } from "zod";

/**
 * The account form (my language), shared by the browser form and the server
 * action.
 */
export const FULL_NAME_MAX = 120;

export const accountSchema = z.object({
    locale: z.enum(["en", "vi"]),
});

export type AccountInput = z.infer<typeof accountSchema>;

/**
 * Changing my sign-in email (spec 3.7): the new address, then the 6-digit code Supabase
 * sends to it. Error messages are keys under `Account.emailChange.errors`.
 */
export const emailChangeSchema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email("emailInvalid")),
});
export type EmailChangeInput = z.infer<typeof emailChangeSchema>;

export const emailCodeSchema = z.object({
    code: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "codeFormat"),
});
export type EmailCodeInput = z.infer<typeof emailCodeSchema>;
