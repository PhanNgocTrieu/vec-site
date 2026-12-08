import { z } from "zod";
import { milestoneDate } from "@/lib/members/milestone-date";
import { todayIso } from "@/lib/validation/person";

export const MILESTONE_NOTE_MAX = 500;
export const MILESTONE_TYPE_NAME_MAX = 60;

// Optional number from a form field ("" = not known).
const optionalInt = z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+$/.test(v), "dateInvalid")
    .transform((v) => (v === "" ? null : Number(v)));

/**
 * A milestone (004 US4): type, a date known to the year, month or day, and a note.
 * Shared by the profile form and the server action. Error messages are keys under
 * `Milestones.errors` in messages/*.json.
 */
export const milestoneSchema = z
    .object({
        typeCode: z.string().trim().min(1, "typeRequired"),
        year: z
            .string()
            .trim()
            .min(1, "yearRequired")
            .refine((v) => v === "" || /^\d{4}$/.test(v), "dateInvalid")
            .transform(Number),
        month: optionalInt,
        day: optionalInt,
        note: z.string().trim().max(MILESTONE_NOTE_MAX, "tooLong"),
    })
    .transform((v, ctx) => {
        const date = milestoneDate(v);
        if (!date) {
            ctx.addIssue({
                code: "custom",
                message: "dateInvalid",
                path: ["year"],
            });
            return z.NEVER;
        }
        if (date.occurredOn > todayIso()) {
            ctx.addIssue({
                code: "custom",
                message: "dateFuture",
                path: ["year"],
            });
            return z.NEVER;
        }
        return { typeCode: v.typeCode, note: v.note, ...date };
    });

export type MilestoneInput = z.input<typeof milestoneSchema>;
export type MilestoneValues = z.output<typeof milestoneSchema>;

/** A milestone type's names (004 plan 3.1, configurable by the Secretary). */
export const milestoneTypeSchema = z.object({
    nameEn: z
        .string()
        .trim()
        .min(1, "nameEnRequired")
        .max(MILESTONE_TYPE_NAME_MAX, "tooLong"),
    nameVi: z
        .string()
        .trim()
        .min(1, "nameViRequired")
        .max(MILESTONE_TYPE_NAME_MAX, "tooLong"),
});

export type MilestoneTypeInput = z.input<typeof milestoneTypeSchema>;
