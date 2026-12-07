import { z } from "zod";
import { FULL_NAME_MAX } from "./account";

export const CONTACT_TOPICS = ["first_visit", "prayer", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];
export const MESSAGE_MAX = 5000;
/** Less than this between opening the form and sending it: a bot (plan 4.1). */
export const MIN_FILL_MS = 3000;

/**
 * The contact form (002 spec US5, plan 4.1), shared by the browser form and the server
 * action. Error messages are keys under `Contact.errors` in messages/*.json.
 */
export const contactSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, "nameRequired")
        .max(FULL_NAME_MAX, "nameTooLong"),
    email: z
        .string()
        .trim()
        .toLowerCase()
        .min(1, "emailRequired")
        .pipe(z.email("emailInvalid").max(254, "emailInvalid")),
    topic: z.enum(CONTACT_TOPICS, "topicRequired"),
    message: z
        .string()
        .trim()
        .min(1, "messageRequired")
        .max(MESSAGE_MAX, "messageTooLong"),
    consent: z.literal(true, "consentRequired"),
    /** One per opened form: a second submit with the same id sends nothing (D9). */
    submissionId: z.uuid(),
    /** When the form was opened (ms since epoch), set by the page's script. */
    startedAt: z.coerce.number().int().nonnegative(),
    /** Honeypot: hidden from people, filled in by bots. */
    website: z.string().max(500).optional().default(""),
    locale: z.enum(["en", "vi"]),
});

export type ContactInput = z.input<typeof contactSchema>;
export type Contact = z.output<typeof contactSchema>;
