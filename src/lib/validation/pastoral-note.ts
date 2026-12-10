import { z } from "zod";
import { isRealDate, todayIso } from "@/lib/validation/person";

// Matches the check on public.pastoral_notes (migration pastoral_notes).
export const PASTORAL_NOTE_MAX = 5000;

/**
 * A pastoral note (004 US7): the day of the visit (not in the future) and what happened.
 * Shared by the browser form and the server actions. Error messages are keys under
 * `PastoralNotes.errors` in messages/*.json.
 */
export const pastoralNoteSchema = z.object({
    visitedOn: z
        .string()
        .trim()
        .refine((v) => isRealDate(v) && v <= todayIso(), "dateInvalid"),
    body: z.string().trim().min(1, "empty").max(PASTORAL_NOTE_MAX, "tooLong"),
});

export type PastoralNoteInput = z.input<typeof pastoralNoteSchema>;
