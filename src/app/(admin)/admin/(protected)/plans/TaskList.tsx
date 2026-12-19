import Link from "next/link";
import { ListChecks } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { ProgressBar } from "@/components/admin/ProgressBar";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import type { TaskView } from "./Tasks";

/**
 * The tasks of a plan as a table (cards on a phone): name, PIC, subtasks done, progress.
 * Opening a task shows its notes and subtasks on a page of its own, so a plan with many
 * tasks stays short.
 */
export async function TaskList({
    planId,
    tasks,
    canManage,
}: {
    planId: string;
    tasks: TaskView[];
    canManage: boolean;
}) {
    const t = await getTranslations("Plans");
    const href = (id: string) => `/admin/plans/${planId}/tasks/${id}`;
    const subtasks = (v: TaskView) =>
        v.subtasks.length === 0
            ? "—"
            : t("subtasksDone", {
                  done: v.subtasks.filter((s) => s.done).length,
                  total: v.subtasks.length,
              });
    const pic = (v: TaskView) => v.picName ?? t("task.noPicShort");

    return (
        <DataTableCard
            headingId="plan-tasks"
            title={t("tasksTitle")}
            count={tasks.length}
            empty={
                tasks.length === 0 ? (
                    <EmptyState
                        icon={ListChecks}
                        headingLevel="h3"
                        title={t("tasksEmpty.title")}
                        body={
                            canManage
                                ? t("tasksEmpty.body")
                                : t("tasksEmpty.readOnly")
                        }
                    />
                ) : undefined
            }
            table={
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("task.title")}</TableHead>
                            <TableHead>{t("columns.pic")}</TableHead>
                            <TableHead>{t("columns.subtasks")}</TableHead>
                            <TableHead className="w-56">
                                {t("columns.progress")}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {tasks.map((v) => (
                            <TableRow key={v.id} data-task-row={v.id}>
                                <TableCell className="max-w-72 font-medium">
                                    <Link
                                        href={href(v.id)}
                                        title={v.title}
                                        className="block truncate underline underline-offset-4"
                                    >
                                        {v.title}
                                    </Link>
                                </TableCell>
                                <TableCell className="max-w-48 truncate">
                                    {pic(v)}
                                </TableCell>
                                <TableCell className="tabular">
                                    {subtasks(v)}
                                </TableCell>
                                <TableCell>
                                    <ProgressBar
                                        value={v.progress}
                                        label={t("task.progressLabel", {
                                            title: v.title,
                                        })}
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {tasks.map((v) => (
                        <RowCard key={v.id}>
                            <div
                                data-task-row={v.id}
                                className="flex flex-col gap-1"
                            >
                                <Link
                                    href={href(v.id)}
                                    className="font-semibold break-words underline underline-offset-4"
                                >
                                    {v.title}
                                </Link>
                                <p className="text-ink-muted text-sm">
                                    {pic(v)} · {subtasks(v)}
                                </p>
                                <ProgressBar
                                    value={v.progress}
                                    label={t("task.progressLabel", {
                                        title: v.title,
                                    })}
                                />
                            </div>
                        </RowCard>
                    ))}
                </RowCards>
            }
        />
    );
}
