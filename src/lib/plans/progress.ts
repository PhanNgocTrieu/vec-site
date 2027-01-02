// Statuses of tasks, subtasks and programs: each keeps its own, chosen by hand. A program
// that is done is locked (spec decision 84).

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** The colour of each status (status badge tones and chart bars): grey, amber, green. */
export const STATUS_TONE = {
    todo: "neutral",
    in_progress: "warning",
    done: "success",
} as const satisfies Record<TaskStatus, string>;
