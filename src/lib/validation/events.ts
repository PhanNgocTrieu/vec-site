import { z } from "zod";
import { isTimeInput } from "@/lib/events/time";

// Events and registrations (005 US4, plan D11–D16), shared by the forms and the server.
// Limits follow the events tables.

export const EVENT_TITLE_MAX = 150;
export const EVENT_DESCRIPTION_MAX = 5000;
export const EVENT_LOCATION_MAX = 200;
export const EVENT_QUESTIONS_MAX = 5;
export const QUESTION_LABEL_MAX = 200;
export const REGISTRATION_NAME_MAX = 120;
export const ANSWER_MAX = 500;
export const GUESTS_MAX = 20;

const optionalTime = z
    .string()
    .refine((v) => v === "" || isTimeInput(v), "timeInvalid");

export const eventQuestion = z
    .object({
        id: z.string().regex(/^[a-z0-9_]{1,20}$/),
        labelEn: z.string().trim().max(QUESTION_LABEL_MAX, "labelTooLong"),
        labelVi: z.string().trim().max(QUESTION_LABEL_MAX, "labelTooLong"),
        required: z.boolean(),
    })
    .refine((q) => q.labelEn !== "" || q.labelVi !== "", {
        message: "labelRequired",
        path: ["labelEn"],
    });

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
        registrationEnabled: z.boolean(),
        capacity: z
            .string()
            .trim()
            .refine(
                (v) => v === "" || (/^\d+$/.test(v) && +v >= 1 && +v <= 10000),
                "capacityInvalid",
            ),
        registrationDeadline: optionalTime,
        questions: z.array(eventQuestion).max(EVENT_QUESTIONS_MAX),
    })
    .refine((v) => v.titleEn !== "" || v.titleVi !== "", {
        message: "titleRequired",
        path: ["titleEn"],
    })
    .refine((v) => v.endsAt === "" || v.endsAt >= v.startsAt, {
        message: "endsBeforeStart",
        path: ["endsAt"],
    })
    .refine(
        (v) =>
            new Set(v.questions.map((q) => q.id)).size === v.questions.length,
        { message: "questionsInvalid", path: ["questions"] },
    );
export type EventInput = z.input<typeof eventSchema>;

/** Someone a manager adds by hand (US4: "thêm người tham dự bằng tay"). */
export const manualRegistrationSchema = z
    .object({
        fullName: z
            .string()
            .trim()
            .min(2, "nameRequired")
            .max(REGISTRATION_NAME_MAX, "nameTooLong"),
        email: z
            .string()
            .trim()
            .refine(
                (v) => v === "" || z.email().safeParse(v).success,
                "emailInvalid",
            ),
        phone: z.string().trim().max(30, "phoneTooLong"),
        guests: z.number().int().min(0).max(GUESTS_MAX, "guestsInvalid"),
    })
    .refine((v) => v.email !== "" || v.phone !== "", {
        message: "contactRequired",
        path: ["phone"],
    });
export type ManualRegistrationInput = z.input<typeof manualRegistrationSchema>;
