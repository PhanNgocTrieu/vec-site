import { z } from "zod";
import { publishFields, publishTimeValid } from "@/lib/content/publish";
import { isTimeInput } from "@/lib/events/time";

// Operation → Home Page, About Us, Visit Us, Contact and Events (spec decisions 43-46),
// shared by the forms and the server actions. Error messages are keys under
// `PublicPages.errors`.

export const PUBLIC_PAGES = ["home", "about", "visit", "contact"] as const;
export type PublicPage = (typeof PUBLIC_PAGES)[number];
export const isPublicPage = (v: string): v is PublicPage =>
    (PUBLIC_PAGES as readonly string[]).includes(v);

const text = (max: number) => z.string().trim().max(max, "tooLong");
const https = z
    .string()
    .trim()
    .max(500, "tooLong")
    .regex(/^$|^https:\/\/\S+$/, "httpsOnly");
const oneOf = (...v: string[]) => v.some((x) => x !== "");

/** A content block: a title and a text in each language (at least one of them). */
export const blockSchema = z
    .object({
        titleEn: text(200),
        titleVi: text(200),
        bodyEn: text(20000),
        bodyVi: text(20000),
        sortOrder: z
            .string()
            .trim()
            .regex(/^\d{1,4}$/, "sortOrder"),
        enabled: z.boolean(),
    })
    .refine((v) => oneOf(v.titleEn, v.titleVi, v.bodyEn, v.bodyVi), {
        message: "blockRequired",
        path: ["titleVi"],
    });
export type BlockInput = z.input<typeof blockSchema>;

/** The church's visiting and contact details (one record). */
export const churchInfoSchema = z.object({
    address: text(300),
    serviceTimesEn: text(500),
    serviceTimesVi: text(500),
    phone: text(40),
    email: z.union([z.literal(""), z.email("emailInvalid").max(200)]),
    mapUrl: https,
    facebookUrl: https,
    youtubeUrl: https,
});
export type ChurchInfoInput = z.input<typeof churchInfoSchema>;

/** An event for the public site: independent of plans and the calendar. */
export const publicEventSchema = z
    .object({
        titleEn: text(200),
        titleVi: text(200),
        descriptionEn: text(5000),
        descriptionVi: text(5000),
        location: text(200),
        startsAt: z.string().refine(isTimeInput, "timeRequired"),
        endsAt: z.string().refine(isTimeInput, "timeRequired"),
        featured: z.boolean(),
        ...publishFields,
    })
    .refine((v) => oneOf(v.titleEn, v.titleVi), {
        message: "titleRequired",
        path: ["titleVi"],
    })
    .refine((v) => v.endsAt >= v.startsAt, {
        message: "endsBeforeStart",
        path: ["endsAt"],
    })
    .refine(publishTimeValid, {
        message: "publishTimeRequired",
        path: ["publishAt"],
    });
export type PublicEventInput = z.input<typeof publicEventSchema>;
