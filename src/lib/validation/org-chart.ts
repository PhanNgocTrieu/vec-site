import { z } from "zod";

export const BOARD_NAME_MAX = 80;
export const SORT_ORDER_MAX = 9999;

const names = {
    nameEn: z.string().trim().max(BOARD_NAME_MAX, "tooLong"),
    nameVi: z.string().trim().max(BOARD_NAME_MAX, "tooLong"),
};
const sortOrder = z
    .number({ error: "sortOrder" })
    .int("sortOrder")
    .min(0, "sortOrder")
    .max(SORT_ORDER_MAX, "sortOrder");
const hasAName = (v: { nameEn: string; nameVi: string }) =>
    v.nameEn !== "" || v.nameVi !== "";

/**
 * A board of the org chart (004 US6), shared by the form and the server action. The
 * flags add group leads, group deputies and everyone of another board automatically.
 * Error messages are keys under `OrgChart.errors`.
 */
export const boardSchema = z
    .object({
        ...names,
        sortOrder,
        includeGroupLeads: z.boolean(),
        includeGroupDeputies: z.boolean(),
        includeBoardId: z.union([z.literal(""), z.uuid()]),
    })
    .refine(hasAName, { message: "nameRequired", path: ["nameVi"] });

export type BoardInput = z.input<typeof boardSchema>;

/** A role in a board (for example Deacon); several people may hold it at once. */
export const boardRoleSchema = z
    .object({ ...names, sortOrder })
    .refine(hasAName, { message: "nameRequired", path: ["nameVi"] });

export type BoardRoleInput = z.input<typeof boardRoleSchema>;

/** A real calendar date as YYYY-MM-DD (a term's start or end). */
export const termDateSchema = z.iso.date("date");

export const BLOCK_DESCRIPTION_MAX = 1000;

/** The job description of an org chart block in both languages (plan D28); may be empty. */
export const blockDescriptionSchema = z.object({
    descriptionEn: z.string().trim().max(BLOCK_DESCRIPTION_MAX, "tooLong"),
    descriptionVi: z.string().trim().max(BLOCK_DESCRIPTION_MAX, "tooLong"),
});

export type BlockDescriptionInput = z.input<typeof blockDescriptionSchema>;
