import { z } from "zod";

// Documents (spec 3.2, decision 21): two parts, each with its own categories (the same
// lists as the documents_category check). Error messages are keys under
// `Documents.errors`.

export const DOCUMENT_PARTS = ["church", "record"] as const;
export type DocumentPart = (typeof DOCUMENT_PARTS)[number];

export const DOCUMENT_CATEGORIES = {
    church: ["program", "appeal", "letter", "report", "other"],
    record: ["meeting_note", "department_note", "cell_group_note", "other"],
} as const satisfies Record<DocumentPart, readonly string[]>;

export const DOCUMENT_TITLE_MAX = 200;
export const DOCUMENT_DESCRIPTION_MAX = 1000;

export const documentSchema = z
    .object({
        part: z.enum(DOCUMENT_PARTS),
        category: z.string(),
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
    })
    .refine(
        (v) =>
            (DOCUMENT_CATEGORIES[v.part] as readonly string[]).includes(
                v.category,
            ),
        { message: "categoryRequired", path: ["category"] },
    );
export type DocumentInput = z.input<typeof documentSchema>;

export const documentColumns = (v: z.output<typeof documentSchema>) => ({
    part: v.part,
    category: v.category,
    title: v.title,
    description: v.description || null,
    document_date: v.documentDate || null,
    group_id: v.groupId || null,
});
