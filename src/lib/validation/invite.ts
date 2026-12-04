import { z } from "zod";
import { FULL_NAME_MAX } from "./account";

/**
 * The invite form, shared by the browser form and the server action. Error messages are
 * keys under `Invite.errors` in messages/*.json. Codes and ids are checked against the
 * database by its foreign keys.
 */
export const inviteSchema = z.object({
    fullName: z
        .string()
        .trim()
        .min(1, "nameRequired")
        .max(FULL_NAME_MAX, "nameTooLong"),
    email: z
        .string()
        .trim()
        .toLowerCase()
        .pipe(z.email("emailInvalid").max(254, "emailInvalid")),
    locale: z.enum(["en", "vi"]),
    // Chosen by hand every time: never derived from the titles (spec US2).
    positionCode: z.string().min(1, "positionRequired"),
    titleIds: z.array(z.uuid()),
    responsibilityCodes: z.array(z.string().min(1)),
});

export type InviteInput = z.input<typeof inviteSchema>;
