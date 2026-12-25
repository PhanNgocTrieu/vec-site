// Statuses of tasks, subtasks and programs (owner, 2026-12-25). A task and a subtask each
// keep their own; a program's is counted from its tasks.

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** The share of a program's tasks that are done (0-100), or null when it has none. */
export function planProgress(tasks: string[]): number | null {
    return tasks.length
        ? Math.round(
              (tasks.filter((s) => s === "done").length / tasks.length) * 100,
          )
        : null;
}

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
