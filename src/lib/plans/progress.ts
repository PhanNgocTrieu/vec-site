// Statuses of tasks, subtasks and programs (owner, 2026-12-25). A task and a subtask each
// keep their own; a program's is counted from its tasks.

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** A program's status (not stored): all tasks done, none started, or in between. */
export function planStatus(tasks: string[]): TaskStatus {
    if (tasks.every((s) => s === "todo")) return "todo";
    return tasks.every((s) => s === "done") ? "done" : "in_progress";
}

/** The colour of each status (status badge tones and chart bars): grey, amber, green. */
export const STATUS_TONE = {
    todo: "neutral",
    in_progress: "warning",
    done: "success",
} as const satisfies Record<TaskStatus, string>;
