import { ListChecks } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DataTableCard, RowCards } from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import {
    Table,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { formatDay } from "@/lib/plans/format";
import { TaskCardRow, TaskTableRow } from "./TaskRows";
import { AddTaskDialog, type TaskView } from "./Tasks";

/**
 * The tasks of a plan as a table (cards on a phone): name, deadline, PIC, progress, with
 * the buttons to add a subtask, edit and delete. An arrow opens the subtasks under a task;
 * a task's own page has its notes and the full subtask editor.
 */
export async function TaskList({
    planId,
    tasks,
    canManage,
    userId,
    members,
    pics,
}: {
    planId: string;
    tasks: TaskView[];
    canManage: boolean;
    /** The signed-in user: the PIC of a task works on it. */
    userId: string;
    members: { value: string; label: string }[];
    /** The admin users a task can be given to (the add popup). */
    pics: { value: string; label: string }[];
}) {
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const props = (v: TaskView) => ({
        task: v,
        href: `/admin/plans/${planId}/tasks/${v.id}`,
        deadlineText: v.deadline ? formatDay(v.deadline, locale) : "—",
        picText: v.picName ?? t("task.noPicShort"),
        canManage,
        canWork: canManage || v.picId === userId,
        members,
    });
    const actionsColumn = canManage || tasks.some((v) => v.picId === userId);

    return (
        <DataTableCard
            headingId="plan-tasks"
            title={t("tasksTitle")}
            count={tasks.length}
            actions={canManage && <AddTaskDialog planId={planId} pics={pics} />}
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
                            <TableHead>{t("task.deadline")}</TableHead>
                            <TableHead>{t("columns.pic")}</TableHead>
                            <TableHead className="w-56">
                                {t("columns.progress")}
                            </TableHead>
                            {actionsColumn && (
                                <TableHead className="text-right">
                                    <span className="sr-only">
                                        {t("columns.actions")}
                                    </span>
                                </TableHead>
                            )}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {tasks.map((v) => (
                            <TaskTableRow key={v.id} {...props(v)} />
                        ))}
                    </TableBody>
                </Table>
            }
            cards={
                <RowCards>
                    {tasks.map((v) => (
                        <TaskCardRow key={v.id} {...props(v)} />
                    ))}
                </RowCards>
            }
        />
    );
}
