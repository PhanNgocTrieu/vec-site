import { z } from "zod";
import { isTimeInput } from "@/lib/events/time";

// Events, shared by the form and the server. Limits follow the events table. Events take
// no registrations (spec-structure.md 3.2).

export const EVENT_TITLE_MAX = 150;
export const EVENT_DESCRIPTION_MAX = 5000;
export const EVENT_LOCATION_MAX = 200;

const optionalTime = z
    .string()
    .refine((v) => v === "" || isTimeInput(v), "timeInvalid");

export const eventSchema = z
    .object({
        titleEn: z.string().trim().max(EVENT_TITLE_MAX, "titleTooLong"),
        titleVi: z.string().trim().max(EVENT_TITLE_MAX, "titleTooLong"),
        descriptionEn: z
            .string()
            .trim()
            .max(EVENT_DESCRIPTION_MAX, "descriptionTooLong"),
        descriptionVi: z
            .string()
            .trim()
            .max(EVENT_DESCRIPTION_MAX, "descriptionTooLong"),
        location: z.string().trim().max(EVENT_LOCATION_MAX, "locationTooLong"),
        slug: z
            .string()
            .trim()
            .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slugInvalid")
            .max(80, "slugInvalid"),
        startsAt: z.string().refine(isTimeInput, "timeRequired"),
        endsAt: optionalTime,
        /** "public", or the id of the group whose internal event it is. */
        audience: z
            .string()
            .refine(
                (v) => v === "public" || z.uuid().safeParse(v).success,
                "audienceRequired",
            ),
        published: z.boolean(),
    })
    .refine((v) => v.titleEn !== "" || v.titleVi !== "", {
        message: "titleRequired",
        path: ["titleEn"],
    })
    .refine((v) => v.endsAt === "" || v.endsAt >= v.startsAt, {
        message: "endsBeforeStart",
        path: ["endsAt"],
    });
export type EventInput = z.input<typeof eventSchema>;
