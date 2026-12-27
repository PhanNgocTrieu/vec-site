import { z } from "zod";

export const SERMON_MAX = {
    title: 200,
    scripture: 200,
    preacher: 120,
    interpreter: 120,
    logistics: 200,
    welcoming: 200,
} as const;

export type SermonField = keyof typeof SERMON_MAX;

/** Who does what each Sunday (table "Responsibility"). */
export const RESPONSIBILITY_FIELDS = [
    "preacher",
    "interpreter",
    "logistics",
    "welcoming",
] as const satisfies SermonField[];
/** What is preached (table "Sermon"). */
export const SERMON_FIELDS = [
    "title",
    "scripture",
] as const satisfies SermonField[];

/** One cell of the Sunday schedule, saved as the user leaves it ("" clears it). */
export const sermonCellSchema = z
    .object({
        sunday: z.iso
            .date()
            .refine((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0),
        field: z.enum([...RESPONSIBILITY_FIELDS, ...SERMON_FIELDS]),
        value: z.string().trim(),
    })
    .refine((v) => v.value.length <= SERMON_MAX[v.field]);
