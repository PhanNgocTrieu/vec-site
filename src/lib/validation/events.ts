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

/** Less than this between opening the public form and sending it: a bot (as 002). */
export const REGISTRATION_MIN_FILL_MS = 3000;

/**
 * The public registration form (005 US4, plan D13), shared by the event page and its
 * server action. Error messages are keys under `PublicEvents.errors`.
 */
export const publicRegistrationSchema = z
    .object({
        eventId: z.uuid(),
        fullName: z
            .string()
            .trim()
            .min(2, "nameRequired")
            .max(REGISTRATION_NAME_MAX, "nameTooLong"),
        email: z
            .string()
            .trim()
            .toLowerCase()
            .refine(
                (v) => v === "" || z.email().safeParse(v).success,
                "emailInvalid",
            ),
        phone: z.string().trim().max(30, "phoneTooLong"),
        guests: z.coerce
            .number()
            .int("guestsInvalid")
            .min(0, "guestsInvalid")
            .max(GUESTS_MAX, "guestsInvalid"),
        /** Answers by question id; the database keeps only the event's own questions. */
        answers: z.record(
            z.string().regex(/^[a-z0-9_]{1,20}$/),
            z.string().trim().max(ANSWER_MAX, "answerTooLong"),
        ),
        consent: z.literal(true, "consentRequired"),
        /** One per opened form: a second submit with the same id adds nothing. */
        submissionId: z.uuid(),
        /** When the form was opened (ms since epoch), set in the browser. */
        startedAt: z.coerce.number().int().nonnegative(),
        /** Honeypot: hidden from people, filled in by bots. */
        website: z.string().max(500).optional().default(""),
    })
    .refine((v) => v.email !== "" || v.phone !== "", {
        message: "contactRequired",
        path: ["email"],
    });
export type PublicRegistrationInput = z.input<typeof publicRegistrationSchema>;
