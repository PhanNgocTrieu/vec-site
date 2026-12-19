"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Check, ChevronDown, ChevronRight, Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { RowCard } from "@/components/admin/DataTableCard";
import { ProgressBar } from "@/components/admin/ProgressBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
    subtaskSchema,
    TASK_TITLE_MAX,
    type SubtaskInput,
} from "@/lib/validation/plans";
import { createSubtask, deleteTask, type PlanResult } from "./actions";
import type { TaskView } from "./Tasks";

type Choice = { value: string; label: string };

/** What a row needs besides the task: texts formatted on the server, and what the user may do. */
export type TaskRowProps = {
    task: TaskView;
    href: string;
    deadlineText: string;
    picText: string;
    canManage: boolean;
    canWork: boolean;
    members: Choice[];
};

/** Adds a subtask under a task, in the list (the PIC or a plan manager). */
function AddSubtask({
    taskId,
    members,
    onDone,
}: {
    taskId: string;
    members: Choice[];
    onDone: () => void;
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<PlanResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<SubtaskInput>({
        resolver: zodResolver(subtaskSchema),
        defaultValues: { title: "", assigneeId: "" },
    });
    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await createSubtask(taskId, values);
            setResult(res);
            if (!res.ok) return;
            reset();
            onDone();
            router.refresh();
        });
    });
    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("subtask.add")}
            className="mt-3 grid gap-2 md:grid-cols-[2fr_1fr_auto] md:items-end"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-2 text-sm md:col-span-3"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-title`}>{t("subtask.title")}</Label>
                <Input
                    id={`${id}-title`}
                    maxLength={TASK_TITLE_MAX}
                    className="h-10"
                    aria-invalid={errors.title ? true : undefined}
                    {...register("title")}
                />
                {errors.title?.message && (
                    <p className="text-destructive text-sm">
                        {t(`errors.${errors.title.message}`)}
                    </p>
                )}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-who`}>{t("subtask.assignee")}</Label>
                <NativeSelect
                    id={`${id}-who`}
                    className="w-full"
                    {...register("assigneeId")}
                >
                    <option value="">{t("subtask.nobody")}</option>
                    {members.map((m) => (
                        <option key={m.value} value={m.value}>
                            {m.label}
                        </option>
                    ))}
                </NativeSelect>
            </div>
            <Button type="submit" className="h-10 px-4" pending={pending}>
                <Plus aria-hidden />
                {t("subtask.addButton")}
            </Button>
        </form>
    );
}

/** The subtasks of a task and, for who may work on it, the form to add one. */
function SubtaskPanel({
    id,
    task,
    canWork,
    members,
    adding,
    onAdded,
}: {
    id: string;
    task: TaskView;
    canWork: boolean;
    members: Choice[];
    adding: boolean;
    onAdded: () => void;
}) {
    const t = useTranslations("Plans");
    return (
        <div id={id} data-subtask-list={task.id}>
            {task.subtasks.length === 0 ? (
                <p className="text-ink-muted text-sm">
                    {t("subtask.noneShort")}
                </p>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {task.subtasks.map((s) => (
                        <li
                            key={s.id}
                            className="flex items-start gap-2 text-sm"
                        >
                            <span
                                aria-hidden
                                className={cn(
                                    "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border",
                                    s.done
                                        ? "bg-primary border-primary text-primary-foreground"
                                        : "border-line bg-surface",
                                )}
                            >
                                {s.done && <Check className="size-3" />}
                            </span>
                            <span
                                className={cn(
                                    "min-w-0 break-words",
                                    s.done && "text-ink-muted line-through",
                                )}
                            >
                                {s.title}
                                {s.assigneeName && (
                                    <span className="text-ink-muted no-underline">
                                        {" "}
                                        ·{" "}
                                        {t("subtask.givenTo", {
                                            name: s.assigneeName,
                                        })}
                                    </span>
                                )}
                            </span>
                            <span className="sr-only">
                                {s.done
                                    ? t("subtask.stateDone")
                                    : t("subtask.stateOpen")}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {canWork && adding && (
                <AddSubtask
                    taskId={task.id}
                    members={members}
                    onDone={onAdded}
                />
            )}
        </div>
    );
}

function Toggle({
    task,
    open,
    onClick,
    controls,
}: {
    task: TaskView;
    open: boolean;
    onClick: () => void;
    controls: string;
}) {
    const t = useTranslations("Plans");
    const Icon = open ? ChevronDown : ChevronRight;
    return (
        <button
            type="button"
            onClick={onClick}
            aria-expanded={open}
            aria-controls={controls}
            aria-label={t(open ? "task.hideSubtasks" : "task.showSubtasks", {
                title: task.title,
            })}
            className="text-ink-muted hover:bg-muted hover:text-heading focus-visible:ring-ring flex size-8 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
        >
            <Icon aria-hidden className="size-4" />
        </button>
    );
}

/** Add a subtask, edit and delete the task: the buttons at the end of a task row. */
function RowButtons({
    task,
    href,
    canManage,
    canWork,
    onAdd,
}: {
    task: TaskView;
    href: string;
    canManage: boolean;
    canWork: boolean;
    onAdd: () => void;
}) {
    const t = useTranslations("Plans");
    return (
        <div className="flex flex-wrap items-center justify-end gap-1">
            {canWork && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onAdd}
                    aria-label={t("task.addSubtaskLabel", {
                        title: task.title,
                    })}
                >
                    <Plus aria-hidden />
                    {t("subtask.addShort")}
                </Button>
            )}
            {canManage && (
                <>
                    <Button asChild variant="ghost" size="sm">
                        <Link
                            href={`${href}?edit=1`}
                            aria-label={t("task.editLabel", {
                                title: task.title,
                            })}
                        >
                            <Pencil aria-hidden />
                            {t("edit")}
                        </Link>
                    </Button>
                    <ConfirmDelete
                        action={deleteTask.bind(null, task.id)}
                        buttonLabel={t("delete")}
                        label={t("task.deleteLabel", { title: task.title })}
                        title={t("task.deleteTitle")}
                        text={t("task.deleteBody")}
                        confirm={t("delete")}
                        cancel={t("cancel")}
                        errors={{
                            forbidden: t("errors.forbidden"),
                            notFound: t("errors.notFound"),
                            failed: t("errors.failed"),
                        }}
                    />
                </>
            )}
        </div>
    );
}

/** One task as a table row; the arrow opens its subtasks under it. */
export function TaskTableRow({
    task,
    href,
    deadlineText,
    picText,
    canManage,
    canWork,
    members,
}: TaskRowProps) {
    const t = useTranslations("Plans");
    const [open, setOpen] = useState(false);
    const [adding, setAdding] = useState(false);
    const panel = useId();
    return (
        <>
            <TableRow data-task-row={task.id}>
                <TableCell className="max-w-72 font-medium">
                    <div className="flex items-center gap-1">
                        <Toggle
                            task={task}
                            open={open}
                            onClick={() => setOpen((v) => !v)}
                            controls={panel}
                        />
                        <Link
                            href={href}
                            title={task.title}
                            className="block min-w-0 truncate underline underline-offset-4"
                        >
                            {task.title}
                        </Link>
                    </div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                    {deadlineText}
                </TableCell>
                <TableCell className="max-w-48 break-words">
                    {picText}
                </TableCell>
                <TableCell>
                    <ProgressBar
                        value={task.progress}
                        label={t("task.progressLabel", { title: task.title })}
                    />
                </TableCell>
                {(canManage || canWork) && (
                    <TableCell>
                        <RowButtons
                            task={task}
                            href={href}
                            canManage={canManage}
                            canWork={canWork}
                            onAdd={() => {
                                setOpen(true);
                                setAdding(true);
                            }}
                        />
                    </TableCell>
                )}
            </TableRow>
            {open && (
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableCell
                        colSpan={canManage || canWork ? 5 : 4}
                        className="pl-12"
                    >
                        <SubtaskPanel
                            id={panel}
                            task={task}
                            canWork={canWork}
                            members={members}
                            adding={adding}
                            onAdded={() => setAdding(false)}
                        />
                    </TableCell>
                </TableRow>
            )}
        </>
    );
}

/** One task as a card on a phone; the arrow opens its subtasks. */
export function TaskCardRow({
    task,
    href,
    deadlineText,
    picText,
    canManage,
    canWork,
    members,
}: TaskRowProps) {
    const t = useTranslations("Plans");
    const [open, setOpen] = useState(false);
    const [adding, setAdding] = useState(false);
    const panel = useId();
    return (
        <RowCard>
            <div data-task-row={task.id} className="flex flex-col gap-1">
                <div className="flex items-start gap-1">
                    <Toggle
                        task={task}
                        open={open}
                        onClick={() => setOpen((v) => !v)}
                        controls={panel}
                    />
                    <Link
                        href={href}
                        className="pt-1 font-semibold break-words underline underline-offset-4"
                    >
                        {task.title}
                    </Link>
                </div>
                <p className="text-ink-muted pl-9 text-sm">
                    {picText} · {deadlineText}
                </p>
                <div className="pl-9">
                    <ProgressBar
                        value={task.progress}
                        label={t("task.progressLabel", { title: task.title })}
                    />
                </div>
                {(canManage || canWork) && (
                    <div className="pl-9">
                        <RowButtons
                            task={task}
                            href={href}
                            canManage={canManage}
                            canWork={canWork}
                            onAdd={() => {
                                setOpen(true);
                                setAdding(true);
                            }}
                        />
                    </div>
                )}
                {open && (
                    <div className="pl-9">
                        <SubtaskPanel
                            id={panel}
                            task={task}
                            canWork={canWork}
                            members={members}
                            adding={adding}
                            onAdded={() => setAdding(false)}
                        />
                    </div>
                )}
            </div>
        </RowCard>
    );
}
