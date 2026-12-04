import type { z } from "zod";
import { inviteSchema } from "./invite";

/**
 * The user edit form (name, position, responsibilities, titles), shared by the browser form
 * and the server action. Same rules and error keys as the invite form; the email and the
 * language belong to the user and are not edited here.
 */
export const userEditSchema = inviteSchema.pick({
    fullName: true,
    positionCode: true,
    responsibilityCodes: true,
    titleIds: true,
});

export type UserEditInput = z.input<typeof userEditSchema>;
