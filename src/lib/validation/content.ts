import { z } from "zod";
import { publishFields, publishTimeValid } from "@/lib/content/publish";

// Posts, ministries, sermons and books (spec 3.3, decision 22), shared by the forms and
// the server actions. Error messages are keys under `Content.errors`.

const text = (max: number) => z.string().trim().max(max, "tooLong");
const https = z
    .string()
    .trim()
    .max(500, "tooLong")
    .regex(/^$|^https:\/\/\S+$/, "httpsOnly");
const date = z
    .string()
    .trim()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "invalidDate");
const path = z.string().nullable();
const oneOf = (a: string, b: string) => a !== "" || b !== "";

export const POST_KINDS = [
    "announcement",
    "poster",
    "sermon",
    "music",
] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const postSchema = z
    .object({
        kind: z.enum(POST_KINDS),
        titleEn: text(200),
        titleVi: text(200),
        bodyEn: text(20000),
        bodyVi: text(20000),
        coverPath: path,
        ...publishFields,
    })
    .refine((v) => oneOf(v.titleEn, v.titleVi), {
        message: "titleRequired",
        path: ["titleVi"],
    })
    .refine(publishTimeValid, { message: "timeRequired", path: ["publishAt"] });
export type PostInput = z.input<typeof postSchema>;

export const ministrySchema = z
    .object({
        nameEn: text(120),
        nameVi: text(120),
        descriptionEn: text(5000),
        descriptionVi: text(5000),
        imagePath: path,
        groupId: z.union([z.literal(""), z.uuid()]),
        sortOrder: z
            .string()
            .trim()
            .regex(/^\d{1,4}$/, "sortOrder"),
        ...publishFields,
    })
    .refine((v) => oneOf(v.nameEn, v.nameVi), {
        message: "nameRequired",
        path: ["nameVi"],
    })
    .refine(publishTimeValid, { message: "timeRequired", path: ["publishAt"] });
export type MinistryInput = z.input<typeof ministrySchema>;

export const sermonSchema = z
    .object({
        titleEn: text(200),
        titleVi: text(200),
        preacher: text(120),
        preachedOn: date,
        videoUrl: https,
        audioUrl: https,
        summaryEn: text(5000),
        summaryVi: text(5000),
        ...publishFields,
    })
    .refine((v) => oneOf(v.titleEn, v.titleVi), {
        message: "titleRequired",
        path: ["titleVi"],
    })
    .refine(publishTimeValid, { message: "timeRequired", path: ["publishAt"] });
export type SermonInput = z.input<typeof sermonSchema>;

export const bookSchema = z
    .object({
        title: z.string().trim().min(1, "titleRequired").max(200, "tooLong"),
        author: text(120),
        descriptionEn: text(5000),
        descriptionVi: text(5000),
        linkUrl: https,
        filePath: path,
        fileName: z.string().trim().max(255).nullable(),
        ...publishFields,
    })
    .refine(publishTimeValid, { message: "timeRequired", path: ["publishAt"] });
export type BookInput = z.input<typeof bookSchema>;

/** A name or title in the reader's language, English as the fallback. */
export const localized = (
    en: string | null,
    vi: string | null,
    locale: string,
) => (locale === "vi" ? vi || en : en || vi) ?? "";
