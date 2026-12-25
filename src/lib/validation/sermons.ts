import { z } from "zod";

export const SERMON_MAX = {
    title: 200,
    scripture: 200,
    preacher: 120,
    interpreter: 120,
} as const;

export type SermonField = keyof typeof SERMON_MAX;

/** One cell of the sermon schedule, saved as the user leaves it ("" clears it). */
export const sermonCellSchema = z
    .object({
        sunday: z.iso
            .date()
            .refine((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0),
        field: z.enum(["title", "scripture", "preacher", "interpreter"]),
        value: z.string().trim(),
    })
    .refine((v) => v.value.length <= SERMON_MAX[v.field]);
