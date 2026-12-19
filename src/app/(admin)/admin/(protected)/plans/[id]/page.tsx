import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProgressBar } from "@/components/admin/ProgressBar";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatEventTime } from "@/lib/events/time";
import {
    planProgress,
    taskProgress,
    type TaskStatus,
} from "@/lib/plans/progress";
import { createClient } from "@/lib/supabase/server";
import { ListChecks } from "lucide-react";
import { deletePlan } from "../actions";
import {
    PLAN_COLUMNS,
    memberChoices,
    picChoices,
    planTitle,
    type PlanRow,
} from "../data";
import { AddTaskForm, TaskCard, type TaskView } from "../Tasks";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata({
    params,
}: PageProps<"/admin/plans/[id]">): Promise<Metadata> {
    const t = await getTranslations("Plans");
    void params;
    return { title: t("detailTitle") };
}

/**
 * One plan (plans.view): its details, and its tasks with their PIC, progress, notes and
 * subtasks. plans.manage edits the plan and its tasks; a task's PIC works on their own.
 */
export default async function PlanPage({
    params,
}: PageProps<"/admin/plans/[id]">) {
    const user = await requirePermission("plans.view");
    const canManage = can(user, "plans.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Plans");
    const locale = await getLocale();

    const supabase = await createClient();
    const [plan, tasks, pics, members] = await Promise.all([
        supabase.from("plans").select(PLAN_COLUMNS).eq("id", id).maybeSingle(),
        supabase
            .from("plan_tasks")
            .select("id, title, pic_id, status, notes, sort_order, created_at")
            .eq("plan_id", id)
            .order("sort_order")
            .order("created_at"),
        picChoices(supabase),
        memberChoices(supabase),
    ]);
    if (plan.error) throw plan.error;
    if (tasks.error) throw tasks.error;
    if (!plan.data) notFound();
    const row = plan.data as PlanRow;

    const taskIds = tasks.data.map((x) => x.id);
    const subs = taskIds.length
        ? await supabase
              .from("plan_subtasks")
              .select(
                  "id, task_id, title, assignee_id, done, sort_order, created_at",
              )
              .in("task_id", taskIds)
              .order("sort_order")
              .order("created_at")
        : { data: [], error: null };
    if (subs.error) throw subs.error;

    const picName = new Map(pics.map((p) => [p.value, p.label]));
    const memberName = new Map(members.map((m) => [m.value, m.label]));
    const views: TaskView[] = tasks.data.map((task) => {
        const own = subs.data.filter((s) => s.task_id === task.id);
        return {
            id: task.id,
            title: task.title,
            picId: task.pic_id,
            picName: task.pic_id ? (picName.get(task.pic_id) ?? null) : null,
            status: task.status as TaskStatus,
            notes: task.notes ?? "",
            progress: taskProgress(
                task.status,
                own.map((s) => s.done),
            ),
            subtasks: own.map((s) => ({
                id: s.id,
                title: s.title,
                assigneeId: s.assignee_id,
                assigneeName: s.assignee_id
                    ? (memberName.get(s.assignee_id) ?? null)
                    : null,
                done: s.done,
            })),
        };
    });
    const overall = planProgress(views.map((v) => v.progress));
    const title = planTitle(row, locale);
    const description =
        (locale === "vi"
            ? row.description_vi || row.description_en
            : row.description_en || row.description_vi) ?? "";

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{
                        added: t("done.added"),
                        saved: t("done.saved"),
                    }}
                />
            </Suspense>
            <PageHeader
                title={title}
                crumbs={[{ label: t("title"), href: "/admin/plans" }]}
                actions={
                    canManage && (
                        <Button asChild variant="outline">
                            <Link href={`/admin/plans/${row.id}/edit`}>
                                {t("edit")}
                            </Link>
                        </Button>
                    )
                }
            />
            <section
                aria-labelledby="plan-info"
                className="border-line bg-surface rounded-card flex flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="plan-info"
                    className="text-heading text-xl font-semibold"
                >
                    {t("infoTitle")}
                </h2>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                    <dt className="text-ink-muted">{t("fields.startsAt")}</dt>
                    <dd>{formatEventTime(row.starts_at, locale)}</dd>
                    <dt className="text-ink-muted">{t("fields.endsAt")}</dt>
                    <dd>{formatEventTime(row.ends_at, locale)}</dd>
                    {row.location && (
                        <>
                            <dt className="text-ink-muted">
                                {t("fields.location")}
                            </dt>
                            <dd>{row.location}</dd>
                        </>
                    )}
                </dl>
                <p className="text-sm whitespace-pre-wrap">
                    {description || t("noDescription")}
                </p>
                {overall !== null && (
                    <ProgressBar
                        value={overall}
                        label={t("overallLabel", { title })}
                    />
                )}
            </section>

            <section
                aria-labelledby="plan-tasks"
                className="flex flex-col gap-4"
            >
                <h2
                    id="plan-tasks"
                    className="text-heading text-xl font-semibold"
                >
                    {t("tasksTitle")}
                </h2>
                {views.length === 0 ? (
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
                ) : (
                    views.map((v) => (
                        <TaskCard
                            key={v.id}
                            task={v}
                            canManage={canManage}
                            canWork={canManage || v.picId === user.id}
                            pics={pics}
                            members={members}
                        />
                    ))
                )}
                {canManage && <AddTaskForm planId={row.id} pics={pics} />}
            </section>

            {canManage && (
                <section
                    aria-labelledby="delete-plan"
                    className="border-line bg-surface rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
                >
                    <h2
                        id="delete-plan"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("deleteHeading")}
                    </h2>
                    <p className="text-ink-muted text-sm">{t("deleteBody")}</p>
                    <ConfirmDelete
                        action={deletePlan.bind(null, row.id)}
                        doneHref="/admin/plans?done=deleted"
                        buttonLabel={t("deletePlan")}
                        title={t("deleteTitle", { title })}
                        text={t("deleteConfirm")}
                        confirm={t("delete")}
                        cancel={t("cancel")}
                        errors={{
                            forbidden: t("errors.forbidden"),
                            notFound: t("errors.notFound"),
                            failed: t("errors.failed"),
                        }}
                        size="lg"
                    />
                </section>
            )}
        </div>
    );
}
