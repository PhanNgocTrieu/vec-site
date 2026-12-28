import { z } from "zod";

export const SERMON_MAX = {
    opening_prayer: 200,
    worship_leader: 200,
    preacher: 120,
    interpreter: 120,
    logistics: 200,
    welcoming: 200,
} as const;

export type SermonField = keyof typeof SERMON_MAX;

/** The columns of the schedule, in order. */
export const SCHEDULE_FIELDS = [
    "opening_prayer",
    "worship_leader",
    "preacher",
    "interpreter",
    "logistics",
    "welcoming",
] as const satisfies SermonField[];

/** The day of a row: always a Sunday. */
export const sundaySchema = z.iso
    .date()
    .refine((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0);

/** One cell of the Sunday schedule, saved as the user leaves it ("" clears it). */
export const sermonCellSchema = z
    .object({
        sunday: sundaySchema,
        field: z.enum(SCHEDULE_FIELDS),
        value: z.string().trim(),
    })
    .refine((v) => v.value.length <= SERMON_MAX[v.field]);
