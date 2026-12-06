// Facts about the church shown on several public pages (home, visit, contact, footer,
// structured data): one place to change them (002 plan D1). Real, public information only;
// never fake data (that lives in fake-data/). Text that differs by language is in messages.
import { z } from "zod";
import { PLACEHOLDER_EN } from "./placeholder.ts";

const placeholder = z.literal(PLACEHOLDER_EN);
const id = z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/, "lowercase id, e.g. sunday-english");

export const serviceTimeSchema = z
    .object({
        /** Its name is in messages: Visit.services.<id>. */
        id,
        /** 0 = Sunday ... 6 = Saturday. */
        weekday: z.number().int().min(0).max(6),
        /** Start time in Vietnam time, 24-hour "HH:mm". */
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:mm"),
        /** End time, same form; optional. */
        endTime: z
            .string()
            .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:mm")
            .optional(),
        /** Language the service is held in. */
        language: z.enum(["en", "vi", "bilingual"]),
    })
    .refine(
        (s) => !s.endTime || s.endTime > s.time,
        "endTime must be after time",
    );

export const churchSchema = z.object({
    /** Street address, written once (a Vietnamese address reads the same in both languages). */
    address: z.union([placeholder, z.string().trim().min(2).max(200)]),
    /**
     * Whether the address is precise enough to find the place: only then the pages link to
     * Google Maps, and `pnpm check:launch` passes.
     */
    addressComplete: z.boolean(),
    /** Regular services; empty until the real times are known (the pages show a placeholder). */
    serviceTimes: z
        .array(serviceTimeSchema)
        .refine(
            (list) => new Set(list.map((s) => s.id)).size === list.length,
            "service ids must be unique",
        ),
    email: z.union([placeholder, z.email()]),
    /**
     * The person who answers the phone, shown next to it. Only with that person's consent
     * (002 spec, decision 2026-12-07).
     */
    contactName: z.string().trim().min(2).max(120).optional(),
    /** As dialled in Vietnam, e.g. "0901 234 567", or with +84. */
    phone: z.union([placeholder, z.string().regex(/^\+?[0-9 ]{8,16}$/)]),
    social: z.array(
        z.object({
            network: z.enum(["facebook", "youtube", "zalo", "instagram"]),
            url: z.url({ protocol: /^https$/ }),
        }),
    ),
});

export type ServiceTime = z.infer<typeof serviceTimeSchema>;
export type Church = z.infer<typeof churchSchema>;

export const church: Church = churchSchema.parse({
    // TODO(content): the full street address (number, street, ward, district), then set
    // addressComplete to true. Only the city for now (2026-12-06).
    address: "Đà Nẵng",
    addressComplete: false,
    serviceTimes: [
        // TODO(content): confirm the service name (messages: Visit.services.sunday-service).
        {
            id: "sunday-service",
            weekday: 0,
            time: "15:00",
            endTime: "17:00",
            language: "bilingual",
        },
    ],
    // The church's shared inbox (2026-12-07).
    email: "visionenglishservice@gmail.com",
    // Given by the contact person themself, to be shown publicly (2026-12-07).
    contactName: "Phan Ngọc Triều",
    phone: "+84 974 210 249",
    // TODO(content): official social media pages (Facebook, YouTube, Zalo...).
    social: [],
});
