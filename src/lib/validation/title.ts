import { z } from "zod";

export const TITLE_NAME_MAX = 80;
export const ABBREVIATION_MAX = 20;

/**
 * The title form (add and edit), shared by the browser form and the server action. Error
 * messages are keys under `Titles.errors` in messages/*.json.
 */
export const titleSchema = z.object({
    nameEn: z
        .string()
        .trim()
        .min(1, "nameEnRequired")
        .max(TITLE_NAME_MAX, "nameTooLong"),
    nameVi: z
        .string()
        .trim()
        .min(1, "nameViRequired")
        .max(TITLE_NAME_MAX, "nameTooLong"),
    abbreviationVi: z
        .string()
        .trim()
        .max(ABBREVIATION_MAX, "abbreviationTooLong"),
});

export type TitleInput = z.input<typeof titleSchema>;
