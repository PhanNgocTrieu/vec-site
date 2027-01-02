"use client";

import {
    CalendarDays,
    ChevronDown,
    ChevronRight,
    CircleDot,
    ListChecks,
    ListTree,
    Plus,
    StickyNote,
    Trash2,
    UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { StatusSelect } from "@/components/admin/StatusSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { TASK_NOTES_MAX, TASK_TITLE_MAX } from "@/lib/validation/plans";
import {
    addSubtask,
    addTask,
    deleteSubtask,
    deleteTask,
    saveSubtask,
    saveTask,
    saveTaskProgress,
} from "./actions";
import { BARE, CELL } from "./cells";
import type { Choice, PicOptions, TaskView } from "./pic";
import { PicInput } from "./PicInput";
import { ErrorText, useAction } from "./useAction";

/** Task, deadline, PIC, status, subtasks, note and the buttons, side by side. */
const COLUMNS =
    "xl:grid-cols-[minmax(0,1.3fr)_8.5rem_10.5rem_8.5rem_6.5rem_minmax(0,1fr)_3rem] xl:gap-0";

const HEADINGS = [
    ["task", ListChecks],
    ["deadline", CalendarDays],
    ["pic", UserRound],
    ["status", CircleDot],
    ["subtasks", ListTree],
    ["note", StickyNote],
] as const;

/** "+": a new blank task at the end of the list. */
export function AddTaskButton({ planId }: { planId: string }) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    return (
        <>
            <Button
                type="button"
                aria-label={t("task.add")}
                pending={pending}
                onClick={() => run(() => addTask(planId))}
            >
                <Plus aria-hidden />
                {t("task.add")}
            </Button>
            <ErrorText error={error} />
        </>
    );
}

function Cell({
    name,
    className,
    children,
}: {
    /** Shown above the cell on a narrow screen. */
    name: string;
    className?: string;
    children?: React.ReactNode;
}) {
    return (
        <div
            className={cn(
                "flex min-w-0 flex-col gap-1",
                CELL,
                !children && "max-xl:hidden",
                className,
            )}
        >
            {children && (
                <span aria-hidden className="text-ink-muted text-xs xl:hidden">
                    {name}
                </span>
            )}
            {children}
        </div>
    );
}

const Text = ({ children }: { children: React.ReactNode }) => (
    <p className="text-sm break-words whitespace-pre-wrap xl:px-1.5 xl:py-1.5">
        {children || "-"}
    </p>
);

/** A line that wraps and saves when left; with `oneLine`, Enter saves too. */
function Area({
    value,
    label,
    max,
    oneLine,
    className,
    onSave,
}: {
    value: string;
    label: string;
    max: number;
    oneLine?: boolean;
    className?: string;
    onSave: (value: string) => void;
}) {
    const [text, setText] = useState(value);
    const [saved, setSaved] = useState(value);
    return (
        <textarea
            rows={1}
            maxLength={max}
            placeholder="-"
            aria-label={label}
            className={cn(
                NATIVE_FIELD,
                BARE,
                "field-sizing-content min-h-9 w-full resize-none px-2 py-1.5",
                className,
            )}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
                if (text === saved) return;
                setSaved(text);
                onSave(text);
            }}
            onKeyDown={(e) => {
                if (!oneLine || e.key !== "Enter") return;
                e.preventDefault();
                e.currentTarget.blur();
            }}
        />
    );
}

function useDeleteErrors() {
    const t = useTranslations("Plans");
    return {
        forbidden: t("errors.forbidden"),
        notFound: t("errors.notFound"),
        failed: t("errors.failed"),
    };
}

function SubtaskRow({
    subtask,
    index,
    task,
    members,
    canWork,
}: {
    subtask: TaskView["subtasks"][number];
    index: number;
    task: string;
    members: Choice[];
    canWork: boolean;
}) {
    const t = useTranslations("Plans");
    const errors = useDeleteErrors();
    const { run, error } = useAction();
    const [status, setStatus] = useState(subtask.status);
    const [who, setWho] = useState(subtask.assigneeId);
    const name = subtask.title || t("subtask.row", { n: index + 1 });
    const label = (field: string) =>
        t("subtask.cellLabel", {
            field: t(`task.fields.${field}`),
            n: index + 1,
            task,
        });
    const known = members.some((m) => m.value === `p:${who}`);
    return (
        <li data-row data-subtask={subtask.id} className="bg-surface-muted/40">
            <div className={cn("grid gap-2 p-3 xl:p-0", COLUMNS)}>
                <Cell name={t("subtask.title")} className="xl:pl-8">
                    {canWork ? (
                        <Area
                            value={subtask.title}
                            label={label("subtask")}
                            max={TASK_TITLE_MAX}
                            oneLine
                            onSave={(title) =>
                                run(() => saveSubtask(subtask.id, { title }))
                            }
                        />
                    ) : (
                        <Text>{subtask.title}</Text>
                    )}
                </Cell>
                <Cell name="" />
                <Cell name={t("task.fields.pic")}>
                    {canWork ? (
                        <NativeSelect
                            className={cn(BARE, "h-9 w-full min-w-0 pl-2")}
                            aria-label={label("pic")}
                            value={who}
                            onChange={(e) => {
                                const assigneeId = e.target.value;
                                setWho(assigneeId);
                                run(() =>
                                    saveSubtask(subtask.id, { assigneeId }),
                                );
                            }}
                        >
                            <option value="">-</option>
                            {who && !known && (
                                <option value={who}>
                                    {subtask.assigneeName}
                                </option>
                            )}
                            {members.map((m) => (
                                <option key={m.value} value={m.value.slice(2)}>
                                    {m.label}
                                </option>
                            ))}
                        </NativeSelect>
                    ) : (
                        <Text>{subtask.assigneeName}</Text>
                    )}
                </Cell>
                <Cell name={t("task.fields.status")}>
                    <StatusSelect
                        value={status}
                        label={label("status")}
                        onChange={
                            canWork
                                ? (next) => {
                                      const before = status;
                                      setStatus(next);
                                      run(
                                          () =>
                                              saveSubtask(subtask.id, {
                                                  status: next,
                                              }),
                                          () => setStatus(before),
                                      );
                                  }
                                : undefined
                        }
                    />
                </Cell>
                <Cell name="" />
                <Cell name="" />
                <div className="flex items-start justify-end xl:p-1.5">
                    {canWork && (
                        <ConfirmDelete
                            action={deleteSubtask.bind(null, subtask.id)}
                            buttonLabel={<Trash2 aria-hidden />}
                            label={t("subtask.deleteLabel", { title: name })}
                            title={t("subtask.deleteTitle")}
                            text={t("subtask.deleteBody")}
                            confirm={t("delete")}
                            cancel={t("cancel")}
                            errors={errors}
                        />
                    )}
                </div>
            </div>
            {error && (
                <div className="p-2">
                    <ErrorText error={error} />
                </div>
            )}
        </li>
    );
}

function TaskRow({
    task,
    index,
    options,
    canManage,
    canWork,
}: {
    task: TaskView;
    index: number;
    options: PicOptions;
    canManage: boolean;
    canWork: boolean;
}) {
    const t = useTranslations("Plans");
    const errors = useDeleteErrors();
    const { run, pending, error } = useAction();
    const [open, setOpen] = useState(false);
    const [deadline, setDeadline] = useState(task.deadline);
    const [savedDeadline, setSavedDeadline] = useState(task.deadline);
    const [status, setStatus] = useState(task.status);
    const panel = useId();
    const name = task.title || t("task.row", { n: index + 1 });
    const label = (field: string) =>
        t("task.cellLabel", {
            field: t(`task.fields.${field}`),
            n: index + 1,
        });
    const done = task.subtasks.filter((s) => s.status === "done").length;
    const total = task.subtasks.length;

    return (
        <li data-row data-task-row={task.id}>
            <div
                className={cn(
                    "hover:bg-surface-muted/40 grid gap-2 p-3 sm:grid-cols-2 xl:p-0",
                    COLUMNS,
                )}
            >
                <Cell name={t("task.fields.task")}>
                    {canManage ? (
                        <Area
                            value={task.title}
                            label={label("task")}
                            max={TASK_TITLE_MAX}
                            oneLine
                            className="text-heading font-medium"
                            onSave={(title) =>
                                run(() => saveTask(task.id, { title }))
                            }
                        />
                    ) : (
                        <Text>{task.title}</Text>
                    )}
                </Cell>
                <Cell name={t("task.fields.deadline")}>
                    {canManage ? (
                        <Input
                            type="date"
                            aria-label={label("deadline")}
                            className={cn(BARE, "h-9 px-1.5")}
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                            onBlur={() => {
                                if (deadline === savedDeadline) return;
                                setSavedDeadline(deadline);
                                run(() => saveTask(task.id, { deadline }));
                            }}
                        />
                    ) : (
                        <Text>{task.deadline}</Text>
                    )}
                </Cell>
                <Cell name={t("task.fields.pic")}>
                    {canManage ? (
                        <PicInput
                            name={task.picName}
                            options={options}
                            label={label("pic")}
                            onSave={(pic) =>
                                run(() => saveTask(task.id, { pic }))
                            }
                        />
                    ) : (
                        <Text>{task.picName}</Text>
                    )}
                </Cell>
                <Cell name={t("task.fields.status")}>
                    <StatusSelect
                        value={status}
                        label={label("status")}
                        onChange={
                            canWork
                                ? (next) => {
                                      const before = status;
                                      setStatus(next);
                                      run(
                                          () =>
                                              saveTaskProgress(task.id, {
                                                  status: next,
                                              }),
                                          () => setStatus(before),
                                      );
                                  }
                                : undefined
                        }
                    />
                </Cell>
                <Cell name={t("task.fields.subtasks")}>
                    <div className="flex items-center">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="tabular px-1.5"
                            aria-expanded={open}
                            aria-controls={panel}
                            aria-label={t(
                                open
                                    ? "task.hideSubtasks"
                                    : "task.showSubtasks",
                                { title: name, count: `${done}/${total}` },
                            )}
                            onClick={() => setOpen((v) => !v)}
                        >
                            {open ? (
                                <ChevronDown aria-hidden />
                            ) : (
                                <ChevronRight aria-hidden />
                            )}
                            {done}/{total}
                        </Button>
                        {canWork && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("task.addSubtaskLabel", {
                                    title: name,
                                })}
                                pending={pending}
                                onClick={() => {
                                    setOpen(true);
                                    run(() => addSubtask(task.id));
                                }}
                            >
                                <Plus aria-hidden />
                            </Button>
                        )}
                    </div>
                </Cell>
                <Cell name={t("task.fields.note")}>
                    {canWork ? (
                        <Area
                            value={task.notes}
                            label={label("note")}
                            max={TASK_NOTES_MAX}
                            onSave={(notes) =>
                                run(() => saveTaskProgress(task.id, { notes }))
                            }
                        />
                    ) : (
                        <Text>{task.notes}</Text>
                    )}
                </Cell>
                <div className="flex items-start justify-end xl:p-1.5">
                    {canManage && (
                        <ConfirmDelete
                            action={deleteTask.bind(null, task.id)}
                            buttonLabel={<Trash2 aria-hidden />}
                            label={t("task.deleteLabel", { title: name })}
                            title={t("task.deleteTitle")}
                            text={t("task.deleteBody")}
                            confirm={t("delete")}
                            cancel={t("cancel")}
                            errors={errors}
                        />
                    )}
                </div>
            </div>
            {error && (
                <div className="p-2">
                    <ErrorText error={error} />
                </div>
            )}
            <ul
                id={panel}
                hidden={!open}
                data-subtask-list={task.id}
                className="divide-line border-line divide-y border-t"
            >
                {task.subtasks.map((s, i) => (
                    <SubtaskRow
                        key={s.id}
                        subtask={s}
                        index={i}
                        task={name}
                        members={options.members}
                        canWork={canWork}
                    />
                ))}
                {total === 0 && (
                    <li className="text-ink-muted px-8 py-2 text-sm">
                        {t("subtask.noneShort")}
                    </li>
                )}
            </ul>
        </li>
    );
}

/** The column headings and one row per task, with its subtasks under it. */
export function TaskRows({
    tasks,
    options,
    canManage,
    userId,
}: {
    tasks: TaskView[];
    options: PicOptions;
    canManage: boolean;
    userId: string | null;
}) {
    const t = useTranslations("Plans");
    return (
        <div className="border-line border-t">
            <div
                aria-hidden
                className={cn(
                    "text-ink-muted border-line hidden border-b text-sm xl:grid",
                    COLUMNS,
                )}
            >
                {HEADINGS.map(([field, Icon]) => (
                    <span
                        key={field}
                        className={cn(
                            "flex items-center gap-1.5",
                            CELL,
                            "xl:px-2 xl:py-2",
                        )}
                    >
                        <Icon className="size-4 shrink-0" />
                        {t(`task.fields.${field}`)}
                    </span>
                ))}
            </div>
            <ul className="divide-line divide-y">
                {tasks.map((task, i) => (
                    <TaskRow
                        key={task.id}
                        task={task}
                        index={i}
                        options={options}
                        canManage={canManage}
                        canWork={
                            canManage ||
                            (userId !== null && task.picProfileId === userId)
                        }
                    />
                ))}
            </ul>
        </div>
    );
}
