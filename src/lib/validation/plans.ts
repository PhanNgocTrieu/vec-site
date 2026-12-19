import { z } from "zod";
import { isTimeInput } from "@/lib/events/time";
import { TASK_STATUSES } from "@/lib/plans/progress";

// Plans, tasks and subtasks (spec decisions 28-31), shared by the forms and the server.
// Error messages are keys under `Plans.errors`.

export const PLAN_TITLE_MAX = 150;
export const PLAN_DESCRIPTION_MAX = 5000;
export const PLAN_LOCATION_MAX = 200;
export const TASK_TITLE_MAX = 200;
export const TASK_NOTES_MAX = 5000;

export const planSchema = z
    .object({
        titleEn: z.string().trim().max(PLAN_TITLE_MAX, "titleTooLong"),
        titleVi: z.string().trim().max(PLAN_TITLE_MAX, "titleTooLong"),
        descriptionEn: z
            .string()
            .trim()
            .max(PLAN_DESCRIPTION_MAX, "descriptionTooLong"),
        descriptionVi: z
            .string()
            .trim()
            .max(PLAN_DESCRIPTION_MAX, "descriptionTooLong"),
        location: z.string().trim().max(PLAN_LOCATION_MAX, "locationTooLong"),
        startsAt: z.string().refine(isTimeInput, "timeRequired"),
        endsAt: z.string().refine(isTimeInput, "timeRequired"),
        /** The department or cell group it is for; "" for the whole church. */
        groupId: z.union([z.literal(""), z.uuid()]),
    })
    .refine((v) => v.titleEn !== "" || v.titleVi !== "", {
        message: "titleRequired",
        path: ["titleEn"],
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
    picId: z.uuid("picRequired"),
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
    assigneeId: z.union([z.literal(""), z.uuid()]),
});
export type SubtaskInput = z.input<typeof subtaskSchema>;
