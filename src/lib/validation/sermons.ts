import { z } from "zod";

export const SERMON_MAX = {
    opening_prayer: 200,
    worship_leader: 200,
    preacher: 120,
    interpreter: 120,
    welcoming: 200,
} as const;

export type SermonField = keyof typeof SERMON_MAX;

/** The columns of the schedule, in order. */
export const SCHEDULE_FIELDS = [
    "opening_prayer",
    "worship_leader",
    "preacher",
    "interpreter",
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

/** The cell group in charge of logistics in a month (its first day); "" clears it. */
export const logisticsSchema = z.object({
    month: z.iso.date().refine((d) => d.endsWith("-01")),
    groupId: z.union([z.literal(""), z.uuid()]),
});

// An announcement card. Error messages are keys under
// `SermonSchedule.announcements.errors`.
export const ANNOUNCEMENT_MAX = {
    title: 200,
    time: 120,
    location: 200,
    content: 5000,
} as const;
export const announcementSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "titleRequired")
        .max(ANNOUNCEMENT_MAX.title, "tooLong"),
    time: z.string().trim().max(ANNOUNCEMENT_MAX.time, "tooLong"),
    location: z.string().trim().max(ANNOUNCEMENT_MAX.location, "tooLong"),
    content: z.string().trim().max(ANNOUNCEMENT_MAX.content, "tooLong"),
});
export type AnnouncementInput = z.input<typeof announcementSchema>;
