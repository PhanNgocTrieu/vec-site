import { z } from "zod";
import { isTimeInput } from "@/lib/events/time";
import { TASK_STATUSES } from "@/lib/plans/progress";

// Plans, tasks, subtasks and plan categories (spec decisions 28-38), shared by the forms and
// the server. Error messages are keys under `Plans.errors`.

export const PLAN_TITLE_MAX = 150;
export const PLAN_DESCRIPTION_MAX = 5000;
export const PLAN_ADDRESS_MAX = 200;
export const PLAN_OBJECT_MAX = 200;
export const TASK_TITLE_MAX = 200;
export const TASK_NOTES_MAX = 5000;
export const CATEGORY_NAME_MAX = 80;
export const PLAN_SITUATION_MAX = 5000;
export const ITEM_TITLE_MAX = 200;
export const ITEM_DETAILS_MAX = 5000;
export const ITEM_NOTE_MAX = 2000;

const optionalUuid = z.union([z.literal(""), z.uuid()]);

export const planSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(1, "titleRequired")
            .max(PLAN_TITLE_MAX, "titleTooLong"),
        description: z
            .string()
            .trim()
            .max(PLAN_DESCRIPTION_MAX, "descriptionTooLong"),
        /** Thực trạng: what the church and people face now. */
        situation: z
            .string()
            .trim()
            .max(PLAN_SITUATION_MAX, "descriptionTooLong"),
        /** Mục tiêu: what the program should achieve. */
        goal: z.string().trim().max(PLAN_SITUATION_MAX, "descriptionTooLong"),
        address: z.string().trim().max(PLAN_ADDRESS_MAX, "addressTooLong"),
        /** Who the plan is for, typed in ("Whole church", "Youth"...). */
        object: z.string().trim().max(PLAN_OBJECT_MAX, "objectTooLong"),
        /** A plan category ("" for none). */
        categoryId: optionalUuid,
        /** The admin user in charge ("" for nobody yet). */
        picId: optionalUuid,
        startsAt: z.string().refine(isTimeInput, "timeRequired"),
        endsAt: z.string().refine(isTimeInput, "timeRequired"),
    })
    .refine((v) => v.endsAt >= v.startsAt, {
        message: "endsBeforeStart",
        path: ["endsAt"],
    });
export type PlanInput = z.input<typeof planSchema>;

export const taskSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "taskTitleRequired")
        .max(TASK_TITLE_MAX, "taskTitleTooLong"),
    description: z
        .string()
        .trim()
        .max(PLAN_DESCRIPTION_MAX, "descriptionTooLong"),
    /** The last day, "yyyy-mm-dd", or "" for none. */
    deadline: z.union([
        z.literal(""),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "deadlineInvalid"),
    ]),
    /** The admin user in charge ("" for nobody). */
    picId: optionalUuid,
});
export type TaskInput = z.input<typeof taskSchema>;

export const taskProgressSchema = z.object({
    status: z.enum(TASK_STATUSES),
    notes: z.string().trim().max(TASK_NOTES_MAX, "notesTooLong"),
});
export type TaskProgressInput = z.input<typeof taskProgressSchema>;

export const subtaskSchema = z.object({
    title: z
        .string()
        .trim()
        .min(1, "taskTitleRequired")
        .max(TASK_TITLE_MAX, "taskTitleTooLong"),
    /** A church member asked to help; "" for nobody in particular. */
    assigneeId: optionalUuid,
});
export type SubtaskInput = z.input<typeof subtaskSchema>;

/** A plan category, set in Functions → Plan categories. */
export const categorySchema = z
    .object({
        nameEn: z.string().trim().max(CATEGORY_NAME_MAX, "tooLong"),
        nameVi: z.string().trim().max(CATEGORY_NAME_MAX, "tooLong"),
        sortOrder: z
            .string()
            .trim()
            .regex(/^\d{1,4}$/, "sortOrder"),
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameEn"],
    });
export type CategoryInput = z.input<typeof categorySchema>;

export const categoryColumns = (v: z.output<typeof categorySchema>) => ({
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    sort_order: Number(v.sortOrder),
});

const clock = z.union([
    z.literal(""),
    z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "timeRequired"),
]);

export const FRAME_TITLE_MAX = 80;
export const frameTitleSchema = z.string().trim().min(1).max(FRAME_TITLE_MAX);

/**
 * One or more cells of a program frame row, as typed in the list ("" clears). `pic` is a
 * department ("g:<id>") or a leader ("p:<id>").
 */
export const programItemPatchSchema = z
    .object({
        startTime: clock,
        endTime: clock,
        title: z.string().trim().max(ITEM_TITLE_MAX, "taskTitleTooLong"),
        details: z.string().trim().max(ITEM_DETAILS_MAX, "descriptionTooLong"),
        pic: z.union([
            z.literal(""),
            z
                .string()
                .regex(/^[gp]:/)
                .refine((v) => z.uuid().safeParse(v.slice(2)).success),
        ]),
        note: z.string().trim().max(ITEM_NOTE_MAX, "notesTooLong"),
    })
    .partial();
export type ProgramItemPatch = z.input<typeof programItemPatchSchema>;
export type ProgramItemValues = Required<ProgramItemPatch>;
