import { z } from "zod";

// Documents (spec 3.2, decisions 21 and 33): two parts; each document has a type (category)
// from public.document_types, which the leadership manages in Functions → Documents. Error
// messages are keys under `Documents.errors` and `DocumentTypes.errors`.

export const DOCUMENT_PARTS = ["church", "record"] as const;
export type DocumentPart = (typeof DOCUMENT_PARTS)[number];

export const DOCUMENT_TITLE_MAX = 200;
export const DOCUMENT_DESCRIPTION_MAX = 1000;

export const DOCUMENT_TYPE_NAME_MAX = 80;

export const documentSchema = z.object({
    part: z.enum(DOCUMENT_PARTS),
    typeId: z.uuid("categoryRequired"),
    title: z
        .string()
        .trim()
        .min(1, "titleRequired")
        .max(DOCUMENT_TITLE_MAX, "tooLong"),
    description: z.string().trim().max(DOCUMENT_DESCRIPTION_MAX, "tooLong"),
    documentDate: z
        .string()
        .trim()
        .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "invalidDate"),
    groupId: z.union([z.literal(""), z.uuid()]),
});
export type DocumentInput = z.input<typeof documentSchema>;

export const documentColumns = (v: z.output<typeof documentSchema>) => ({
    part: v.part,
    type_id: v.typeId,
    title: v.title,
    description: v.description || null,
    document_date: v.documentDate || null,
    group_id: v.groupId || null,
});

/** A document type (category), added in Functions → Documents. */
export const documentTypeSchema = z
    .object({
        part: z.enum(DOCUMENT_PARTS),
        nameEn: z.string().trim().max(DOCUMENT_TYPE_NAME_MAX, "tooLong"),
        nameVi: z.string().trim().max(DOCUMENT_TYPE_NAME_MAX, "tooLong"),
        sortOrder: z
            .string()
            .trim()
            .regex(/^\d{1,4}$/, "sortOrder"),
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameEn"],
    });
export type DocumentTypeInput = z.input<typeof documentTypeSchema>;

export const documentTypeColumns = (
    v: z.output<typeof documentTypeSchema>,
) => ({
    part: v.part,
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    sort_order: Number(v.sortOrder),
});
