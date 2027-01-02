import { ListChecks } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DataTableCard } from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import type { createClient } from "@/lib/supabase/server";
import type { TaskView } from "./pic";
import { picOptions } from "./pic-options";
import { AddTaskButton, TaskRows } from "./TaskRows";

/**
 * The tasks of a plan as a list edited in place: task, deadline, PIC, status, subtasks and
 * note. plans.manage changes everything; a task's PIC its status, note and subtasks.
 */
export async function TaskList({
    supabase,
    planId,
    tasks,
    canManage,
    userId,
}: {
    supabase: Awaited<ReturnType<typeof createClient>>;
    planId: string;
    tasks: TaskView[];
    canManage: boolean;
    /** The signed-in user: the PIC of a task works on it. Null: nobody does, it is locked. */
    userId: string | null;
}) {
    const t = await getTranslations("Plans");
    const options = await picOptions(supabase, await getLocale());

    return (
        <DataTableCard
            headingId="plan-tasks"
            title={t("tasksTitle")}
            count={tasks.length}
            actions={canManage && <AddTaskButton planId={planId} />}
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
            cards={
                <TaskRows
                    tasks={tasks}
                    options={options}
                    canManage={canManage}
                    userId={userId}
                />
            }
        />
    );
}
