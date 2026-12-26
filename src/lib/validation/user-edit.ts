import type { z } from "zod";
import { inviteSchema } from "./invite";

/**
 * The user edit form (position, responsibilities), shared by the browser form and
 * the server action. Same rules and error keys as the invite form; the email and the
 * language belong to the user, the name to their member record.
 */
export const userEditSchema = inviteSchema.pick({
    positionCode: true,
    responsibilityCodes: true,
});

export type UserEditInput = z.input<typeof userEditSchema>;
