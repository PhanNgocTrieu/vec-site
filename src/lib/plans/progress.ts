// Progress of a task (spec decision 31): a task with subtasks shows the share of subtasks
// done; one without has a status. Shared by the server pages and the task cards.

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

const STATUS_PERCENT: Record<TaskStatus, number> = {
    todo: 0,
    in_progress: 50,
    done: 100,
};

/** 0-100 for a task; `subtasks` are the `done` flags of its subtasks. */
export function taskProgress(status: string, subtasks: boolean[]): number {
    if (subtasks.length)
        return Math.round(
            (subtasks.filter(Boolean).length / subtasks.length) * 100,
        );
    return STATUS_PERCENT[status as TaskStatus] ?? 0;
}

/** Average progress of a plan's tasks, or null when it has none. */
export function planProgress(tasks: number[]): number | null {
    return tasks.length
        ? Math.round(tasks.reduce((s, p) => s + p, 0) / tasks.length)
        : null;
}

/**
 * A plan's status (spec decision 35) is not stored: no tasks or 0% is To Do, 100% is Done,
 * anything between is In Progress.
 */
export function planStatus(progress: number | null): TaskStatus {
    if (progress === null || progress <= 0) return "todo";
    return progress >= 100 ? "done" : "in_progress";
}

/** The colour of each status (status badge tones and chart bars): grey, amber, green. */
export const STATUS_TONE = {
    todo: "neutral",
    in_progress: "warning",
    done: "success",
} as const satisfies Record<TaskStatus, string>;
