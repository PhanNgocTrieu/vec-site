import { z } from "zod";
import { isDay } from "@/lib/attendance/dates";

/** Limits shared with the database (009 plan 3.1). */
export const PLAN_TITLE_MAX = 150;
export const PLAN_DESCRIPTION_MAX = 4000;
export const ACTIVITY_TITLE_MAX = 150;
export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 2000;
export const NOTE_MAX = 2000;
export const FOLLOW_UP_MAX = 500;
/** Admin users one task may go to. */
export const TASK_ASSIGNEES_MAX = 10;

export const PLAN_STATUSES = ["active", "done", "cancelled"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export const TASK_STATUSES = [
    "todo",
    "doing",
    "blocked",
    "done",
    "cancelled",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const VISIT_METHODS = ["home", "phone", "church", "other"] as const;
export type VisitMethod = (typeof VISIT_METHODS)[number];
export const VISIT_STATUSES = ["to_visit", "waiting", "visited"] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];

const day = z.string().refine(isDay, { message: "day" });
const optionalDay = z.union([z.literal(""), day]);
const text = (max: number) =>
    z
        .string()
        .trim()
        .min(1, { message: "required" })
        .max(max, { message: "tooLong" });
const optionalText = (max: number) =>
    z.string().trim().max(max, { message: "tooLong" });
const optionalId = z.union([z.literal(""), z.uuid()]);

/** A plan (009 US1). Dates are YYYY-MM-DD; the end is not before the start. */
export const planSchema = z
    .object({
        groupId: z.uuid({ message: "required" }),
        title: text(PLAN_TITLE_MAX),
        description: optionalText(PLAN_DESCRIPTION_MAX),
        startsOn: day,
        endsOn: day,
        ownerId: optionalId,
        status: z.enum(PLAN_STATUSES),
    })
    .refine((v) => v.endsOn >= v.startsOn, {
        path: ["endsOn"],
        message: "endBeforeStart",
    });
export type PlanInput = z.input<typeof planSchema>;

export const activitySchema = z.object({
    title: text(ACTIVITY_TITLE_MAX),
    dueOn: optionalDay,
});
export type ActivityInput = z.input<typeof activitySchema>;

/** A task (009 US2): given to admin users only (plan D2). */
export const taskSchema = z.object({
    activityId: z.uuid(),
    title: text(TASK_TITLE_MAX),
    description: optionalText(TASK_DESCRIPTION_MAX),
    dueOn: optionalDay,
    assigneeIds: z
        .array(z.uuid())
        .max(TASK_ASSIGNEES_MAX, { message: "tooMany" }),
});
export type TaskInput = z.input<typeof taskSchema>;

/** A status change: "blocked" needs a note saying what blocks it (plan D5). */
export const taskStatusSchema = z
    .object({
        status: z.enum(TASK_STATUSES),
        note: optionalText(NOTE_MAX),
    })
    .refine((v) => v.status !== "blocked" || v.note.length > 0, {
        path: ["note"],
        message: "blockedNeedsNote",
    });
export type TaskStatusInput = z.input<typeof taskStatusSchema>;

export const noteSchema = z.object({ body: text(NOTE_MAX) });

/** A visit (009 US5): the visit date is needed once visited. */
export const visitSchema = z
    .object({
        personId: z.uuid({ message: "required" }),
        visitorId: z.uuid({ message: "required" }),
        plannedOn: day,
        method: z.enum(VISIT_METHODS),
        status: z.enum(VISIT_STATUSES),
        visitedOn: optionalDay,
        followUp: optionalText(FOLLOW_UP_MAX),
    })
    .refine((v) => v.status !== "visited" || v.visitedOn !== "", {
        path: ["visitedOn"],
        message: "visitedNeedsDate",
    });
export type VisitInput = z.input<typeof visitSchema>;
