"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { StatusBadge } from "@/components/ui/status-badge";
import type { MinistryError, MinistryResult } from "@/lib/ministries/errors";
import { cn } from "@/lib/utils";
import {
    ACTIVITY_TITLE_MAX,
    TASK_DESCRIPTION_MAX,
    TASK_TITLE_MAX,
    activitySchema,
    taskSchema,
    type TaskStatus,
} from "@/lib/validation/ministries";
import {
    createActivity,
    createTask,
    deleteActivity,
    deleteTask,
    updateActivity,
    updateTask,
} from "../actions";
import { ConfirmDelete } from "../ConfirmDelete";
import type { Choice } from "../PlanForm";
import { TaskNotes } from "../TaskNotes";
import { TaskStatusControl } from "../TaskStatusControl";

export type Activity = {
    id: string;
    title: string;
    dueOn: string | null;
    version: number;
};
export type Assignee = { id: string; name: string; notResponsible: boolean };
export type Task = {
    id: string;
    activityId: string;
    title: string;
    description: string | null;
    dueOn: string | null;
    status: TaskStatus;
    version: number;
    overdue: boolean;
    mine: boolean;
    noteCount: number;
    assignees: Assignee[];
};

/** A YYYY-MM-DD date as the reader's locale writes it. */
function useDay() {
    const format = useFormatter();
    return (day: string) =>
        format.dateTime(new Date(`${day}T00:00:00Z`), {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        });
}

/**
 * Activities of a plan and their tasks (009 US1, US2). Editors add, change and remove
 * them; the people given a task change its status and write notes (plan D5).
 */
export function PlanBoard({
    planId,
    activities,
    tasks,
    people,
    canEdit,
}: {
    planId: string;
    activities: Activity[];
    tasks: Task[];
    people: Choice[];
    canEdit: boolean;
}) {
    const t = useTranslations("Plans");
    return (
        <section
            aria-labelledby="plan-activities"
            className="flex flex-col gap-4"
        >
            <h2
                id="plan-activities"
                className="font-heading text-xl font-semibold"
            >
                {t("activity.heading")}
            </h2>
            {activities.length === 0 && (
                <p className="text-muted-foreground">
                    {canEdit ? t("activity.emptyEditor") : t("activity.empty")}
                </p>
            )}
            {activities.map((a) => (
                <ActivityCard
                    key={a.id}
                    activity={a}
                    activities={activities}
                    tasks={tasks.filter((task) => task.activityId === a.id)}
                    people={people}
                    canEdit={canEdit}
                />
            ))}
            {canEdit && <ActivityForm planId={planId} />}
        </section>
    );
}

function ErrorText({ error }: { error: MinistryError | null }) {
    const t = useTranslations("Plans");
    return error ? (
        <p role="alert" className="text-destructive text-sm">
            {t(`saveErrors.${error}`)}
        </p>
    ) : null;
}

/** Runs a server action, then refreshes the page; keeps its error for the form. */
function useAction() {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<MinistryError | null>(null);
    const run = (
        action: () => Promise<MinistryResult>,
        onDone?: () => void,
    ) => {
        setError(null);
        startTransition(async () => {
            const res = await action();
            if (!res.ok) {
                setError(res.error);
                return;
            }
            onDone?.();
            router.refresh();
        });
    };
    return { pending, error, setError, run };
}

function ActivityForm({
    planId,
    activity,
    onDone,
}: {
    planId: string;
    activity?: Activity;
    onDone?: () => void;
}) {
    const t = useTranslations("Plans");
    const id = useId();
    const [title, setTitle] = useState(activity?.title ?? "");
    const [dueOn, setDueOn] = useState(activity?.dueOn ?? "");
    const { pending, error, setError, run } = useAction();

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const input = { title, dueOn };
        if (!activitySchema.safeParse(input).success) {
            setError("invalid");
            return;
        }
        run(
            () =>
                activity
                    ? updateActivity(activity.id, activity.version, input)
                    : createActivity(planId, input),
            () => {
                if (!activity) {
                    setTitle("");
                    setDueOn("");
                }
                onDone?.();
            },
        );
    };

    return (
        <form
            onSubmit={submit}
            noValidate
            aria-label={
                activity ? t("activity.editLabel") : t("activity.addLabel")
            }
            className={cn(
                "flex flex-wrap items-end gap-3",
                !activity &&
                    "border-line bg-surface rounded-card border border-dashed p-4",
            )}
        >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:min-w-64">
                <Label htmlFor={`${id}-title`}>{t("activity.title")}</Label>
                <Input
                    id={`${id}-title`}
                    value={title}
                    maxLength={ACTIVITY_TITLE_MAX}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-11"
                />
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-due`}>{t("activity.dueOn")}</Label>
                <Input
                    id={`${id}-due`}
                    type="date"
                    value={dueOn}
                    onChange={(e) => setDueOn(e.target.value)}
                    className="h-11"
                />
            </div>
            <Button type="submit" disabled={pending} className="h-11">
                {activity ? t("save") : t("activity.add")}
            </Button>
            {activity && (
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onDone}
                    className="h-11"
                >
                    {t("cancel")}
                </Button>
            )}
            <div className="basis-full">
                <ErrorText error={error} />
            </div>
        </form>
    );
}

function ActivityCard({
    activity,
    activities,
    tasks,
    people,
    canEdit,
}: {
    activity: Activity;
    activities: Activity[];
    tasks: Task[];
    people: Choice[];
    canEdit: boolean;
}) {
    const t = useTranslations("Plans");
    const day = useDay();
    const [editing, setEditing] = useState(false);
    const [adding, setAdding] = useState(false);
    const { pending, error, run } = useAction();

    return (
        <article
            data-activity={activity.id}
            aria-labelledby={`activity-${activity.id}`}
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4"
        >
            {editing ? (
                <ActivityForm
                    planId=""
                    activity={activity}
                    onDone={() => setEditing(false)}
                />
            ) : (
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                        <h3
                            id={`activity-${activity.id}`}
                            className="font-heading text-lg font-semibold break-words"
                        >
                            {activity.title}
                        </h3>
                        {activity.dueOn && (
                            <p className="text-muted-foreground text-sm">
                                {t("dueOn", { date: day(activity.dueOn) })}
                            </p>
                        )}
                    </div>
                    {canEdit && (
                        <div className="flex flex-wrap gap-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditing(true)}
                                aria-label={t("editFor", {
                                    title: activity.title,
                                })}
                                className="h-10"
                            >
                                {t("edit")}
                            </Button>
                            <ConfirmDelete
                                label={t("remove")}
                                ariaLabel={t("removeFor", {
                                    title: activity.title,
                                })}
                                title={t("activity.removeTitle")}
                                body={t("activity.removeBody", {
                                    title: activity.title,
                                    count: tasks.length,
                                })}
                                disabled={pending}
                                onConfirm={() =>
                                    run(() => deleteActivity(activity.id))
                                }
                            />
                        </div>
                    )}
                </div>
            )}
            <ErrorText error={error} />

            {tasks.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t("task.empty")}
                </p>
            ) : (
                <ul className="divide-line flex flex-col divide-y">
                    {tasks.map((task) => (
                        <TaskItem
                            key={task.id}
                            task={task}
                            activities={activities}
                            people={people}
                            canEdit={canEdit}
                        />
                    ))}
                </ul>
            )}

            {canEdit &&
                (adding ? (
                    <TaskForm
                        activityId={activity.id}
                        activities={activities}
                        people={people}
                        onDone={() => setAdding(false)}
                    />
                ) : (
                    <div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setAdding(true)}
                            aria-label={t("task.addFor", {
                                title: activity.title,
                            })}
                            className="h-10"
                        >
                            {t("task.add")}
                        </Button>
                    </div>
                ))}
        </article>
    );
}

function TaskItem({
    task,
    activities,
    people,
    canEdit,
}: {
    task: Task;
    activities: Activity[];
    people: Choice[];
    canEdit: boolean;
}) {
    const t = useTranslations("Plans");
    const day = useDay();
    const [editing, setEditing] = useState(false);
    const { pending, error, run } = useAction();
    const stuck = task.status === "blocked" || task.overdue;

    if (editing)
        return (
            <li className="py-3">
                <TaskForm
                    activityId={task.activityId}
                    task={task}
                    activities={activities}
                    people={people}
                    onDone={() => setEditing(false)}
                />
            </li>
        );

    return (
        <li
            data-task={task.id}
            className={cn(
                "flex flex-col gap-2 py-3",
                stuck && "border-l-warning-dot -ml-4 border-l-4 pl-3",
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="font-semibold break-words">{task.title}</p>
                    {task.description && (
                        <p className="text-muted-foreground text-sm break-words whitespace-pre-line">
                            {task.description}
                        </p>
                    )}
                </div>
                <StatusBadge
                    domain="task"
                    status={task.status}
                    label={t(`taskStatus.${task.status}`)}
                />
            </div>
            <p className="text-sm">
                {task.assignees.length === 0
                    ? t("task.nobody")
                    : task.assignees.map((a, i) => (
                          <span key={a.id}>
                              {i > 0 && ", "}
                              {a.name}
                              {a.notResponsible && (
                                  <span className="text-warning-fg font-semibold">
                                      {" "}
                                      <TriangleAlert
                                          aria-hidden
                                          className="inline size-4 align-text-bottom"
                                      />{" "}
                                      {t("task.notResponsible")}
                                  </span>
                              )}
                          </span>
                      ))}
                {task.dueOn && (
                    <span
                        className={cn(
                            task.overdue && "text-danger-fg font-semibold",
                        )}
                    >
                        {" · "}
                        {task.overdue
                            ? t("task.overdueOn", { date: day(task.dueOn) })
                            : t("dueOn", { date: day(task.dueOn) })}
                    </span>
                )}
            </p>
            {(task.mine || canEdit) && (
                <TaskStatusControl
                    taskId={task.id}
                    title={task.title}
                    version={task.version}
                    status={task.status}
                />
            )}
            <TaskNotes
                taskId={task.id}
                title={task.title}
                count={task.noteCount}
            />
            {canEdit && (
                <div className="flex flex-wrap gap-1">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(true)}
                        aria-label={t("editFor", { title: task.title })}
                        className="h-10"
                    >
                        {t("edit")}
                    </Button>
                    <ConfirmDelete
                        label={t("remove")}
                        ariaLabel={t("removeFor", { title: task.title })}
                        title={t("task.removeTitle")}
                        body={t("task.removeBody", { title: task.title })}
                        disabled={pending}
                        onConfirm={() => run(() => deleteTask(task.id))}
                    />
                </div>
            )}
            <ErrorText error={error} />
        </li>
    );
}

function TaskForm({
    activityId,
    task,
    activities,
    people,
    onDone,
}: {
    activityId: string;
    task?: Task;
    activities: Activity[];
    people: Choice[];
    onDone: () => void;
}) {
    const t = useTranslations("Plans");
    const id = useId();
    const [values, setValues] = useState({
        activityId,
        title: task?.title ?? "",
        description: task?.description ?? "",
        dueOn: task?.dueOn ?? "",
        assigneeIds: task?.assignees.map((a) => a.id) ?? [],
    });
    const { pending, error, setError, run } = useAction();
    // Someone given the task who can no longer be chosen still shows, to be taken off.
    const choices = [
        ...people,
        ...(task?.assignees
            .filter((a) => !people.some((p) => p.value === a.id))
            .map((a) => ({ value: a.id, label: a.name })) ?? []),
    ];

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!taskSchema.safeParse(values).success) {
            setError("invalid");
            return;
        }
        run(
            () =>
                task
                    ? updateTask(task.id, task.version, values)
                    : createTask(values),
            onDone,
        );
    };

    return (
        <form
            onSubmit={submit}
            noValidate
            aria-label={task ? t("task.editLabel") : t("task.addLabel")}
            className="bg-surface-muted flex flex-col gap-3 rounded-md p-3"
        >
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-title`}>{t("task.title")}</Label>
                <Input
                    id={`${id}-title`}
                    value={values.title}
                    maxLength={TASK_TITLE_MAX}
                    onChange={(e) =>
                        setValues({ ...values, title: e.target.value })
                    }
                    className="h-11"
                />
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-description`}>
                    {t("task.description")}
                </Label>
                <textarea
                    id={`${id}-description`}
                    rows={2}
                    maxLength={TASK_DESCRIPTION_MAX}
                    value={values.description}
                    onChange={(e) =>
                        setValues({ ...values, description: e.target.value })
                    }
                    className={cn(NATIVE_FIELD, "py-2")}
                />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-due`}>{t("task.dueOn")}</Label>
                    <Input
                        id={`${id}-due`}
                        type="date"
                        value={values.dueOn}
                        onChange={(e) =>
                            setValues({ ...values, dueOn: e.target.value })
                        }
                        className="h-11"
                    />
                </div>
                {task && activities.length > 1 && (
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${id}-activity`}>
                            {t("task.activity")}
                        </Label>
                        <select
                            id={`${id}-activity`}
                            value={values.activityId}
                            onChange={(e) =>
                                setValues({
                                    ...values,
                                    activityId: e.target.value,
                                })
                            }
                            className={cn(NATIVE_FIELD, "h-11")}
                        >
                            {activities.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.title}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>
            <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">
                    {t("task.givenTo")}
                </legend>
                {choices.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                        {t("task.noPeople")}
                    </p>
                ) : (
                    <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
                        {choices.map((p) => {
                            const checked = values.assigneeIds.includes(
                                p.value,
                            );
                            return (
                                <label
                                    key={p.value}
                                    className="flex min-h-11 items-center gap-2 text-sm"
                                >
                                    <Checkbox
                                        checked={checked}
                                        onCheckedChange={(on) =>
                                            setValues({
                                                ...values,
                                                assigneeIds: on
                                                    ? [
                                                          ...values.assigneeIds,
                                                          p.value,
                                                      ]
                                                    : values.assigneeIds.filter(
                                                          (v) => v !== p.value,
                                                      ),
                                            })
                                        }
                                    />
                                    {p.label}
                                </label>
                            );
                        })}
                    </div>
                )}
            </fieldset>
            <ErrorText error={error} />
            <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={pending} className="h-11">
                    {pending ? t("saving") : task ? t("save") : t("task.add")}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onDone}
                    className="h-11"
                >
                    {t("cancel")}
                </Button>
            </div>
        </form>
    );
}
