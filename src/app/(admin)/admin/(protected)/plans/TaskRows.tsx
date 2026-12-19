"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { RowCard } from "@/components/admin/DataTableCard";
import { ProgressBar } from "@/components/admin/ProgressBar";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { TaskView } from "./Tasks";

/** The subtasks of a task, read only (they are changed on the task's own page). */
function Subtasks({ task, id }: { task: TaskView; id: string }) {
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

/** One task as a table row; the button opens its subtasks under it. */
export function TaskTableRow({
    task,
    href,
    subtasksText,
    picText,
}: {
    task: TaskView;
    href: string;
    subtasksText: string;
    picText: string;
}) {
    const t = useTranslations("Plans");
    const [open, setOpen] = useState(false);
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
                <TableCell className="max-w-48 truncate">{picText}</TableCell>
                <TableCell className="tabular">{subtasksText}</TableCell>
                <TableCell>
                    <ProgressBar
                        value={task.progress}
                        label={t("task.progressLabel", { title: task.title })}
                    />
                </TableCell>
            </TableRow>
            {open && (
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableCell colSpan={4} className="pl-12">
                        <Subtasks task={task} id={panel} />
                    </TableCell>
                </TableRow>
            )}
        </>
    );
}

/** One task as a card on a phone; the button opens its subtasks. */
export function TaskCardRow({
    task,
    href,
    summary,
}: {
    task: TaskView;
    href: string;
    summary: string;
}) {
    const t = useTranslations("Plans");
    const [open, setOpen] = useState(false);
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
                <p className="text-ink-muted pl-9 text-sm">{summary}</p>
                <div className="pl-9">
                    <ProgressBar
                        value={task.progress}
                        label={t("task.progressLabel", { title: task.title })}
                    />
                </div>
                {open && (
                    <div className="pl-9">
                        <Subtasks task={task} id={panel} />
                    </div>
                )}
            </div>
        </RowCard>
    );
}
