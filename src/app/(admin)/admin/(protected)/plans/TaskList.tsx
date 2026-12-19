import { ListChecks } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTableCard, RowCards } from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import {
    Table,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { TaskCardRow, TaskTableRow } from "./TaskRows";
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
                            <TaskTableRow
                                key={v.id}
                                task={v}
                                href={href(v.id)}
                                subtasksText={subtasks(v)}
                                picText={pic(v)}
                            />
                        ))}
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {tasks.map((v) => (
                        <TaskCardRow
                            key={v.id}
                            task={v}
                            href={href(v.id)}
                            summary={`${pic(v)} · ${subtasks(v)}`}
                        />
                    ))}
                </RowCards>
            }
        />
    );
}
