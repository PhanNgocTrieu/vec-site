import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { TriangleAlert } from "lucide-react";
import { z } from "zod";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireActiveUser } from "@/lib/auth/permissions";
import { planGroupName } from "@/lib/ministries/pinned";
import { createClient } from "@/lib/supabase/server";
import { TASK_STATUSES, type TaskStatus } from "@/lib/validation/ministries";
import { assignablePeople, planGroups } from "@/lib/ministries/data";
import { PlanBoard, type Assignee } from "./PlanBoard";
import { PlanEditor } from "./PlanEditor";

// Admin pages render per request (see the admin layout).
export const instant = false;

async function loadPlan(id: string) {
    if (!z.uuid().safeParse(id).success) return null;
    const supabase = await createClient();
    // RLS returns the plan only to those who may read it (009 plan D4).
    const { data, error } = await supabase
        .from("ministry_plans")
        .select(
            "id, group_id, title, description, starts_on, ends_on, owner_id, status, version",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    return data;
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("detailTitle") };
}

const asStatus = (s: string): TaskStatus =>
    (TASK_STATUSES as readonly string[]).includes(s)
        ? (s as TaskStatus)
        : "todo";

/** One plan: its activities, tasks, progress and notes (009 US1, US2; plan D5–D8). */
export default async function PlanPage({
    params,
}: PageProps<"/admin/plans/[id]">) {
    await requireActiveUser();
    const { id } = await params;
    const plan = await loadPlan(id);
    if (!plan) notFound();
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const format = await getFormatter();
    const supabase = await createClient();

    const [groups, activities, tasks, progress] = await Promise.all([
        planGroups(supabase, locale),
        supabase
            .from("plan_activities")
            .select("id, title, due_on, version")
            .eq("plan_id", id)
            .order("due_on", { ascending: true, nullsFirst: false })
            .order("created_at"),
        supabase.rpc("plan_task_list", { p_plan_id: id }),
        supabase.rpc("plan_progress", { p_plan_id: id }),
    ]);
    if (activities.error) throw activities.error;
    if (tasks.error) throw tasks.error;
    if (progress.error) throw progress.error;
    const group = groups.find((g) => g.id === plan.group_id);
    const canEdit = Boolean(group?.canEdit);
    const people = canEdit ? await assignablePeople(supabase) : [];
    const owner = plan.owner_id
        ? (people.find((p) => p.id === plan.owner_id)?.fullName ??
          (
              await supabase.rpc("plan_overview", { p_group_id: plan.group_id })
          ).data?.find((p) => p.id === plan.id)?.owner_name)
        : null;
    const overall = progress.data.find((r) => r.profile_id === null);
    const perPerson = progress.data
        .filter((r) => r.profile_id !== null)
        .sort((a, b) =>
            (a.full_name ?? "").localeCompare(b.full_name ?? "", locale),
        );
    const day = (d: string) =>
        format.dateTime(new Date(`${d}T00:00:00Z`), {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        });
    const done =
        overall && overall.total > 0
            ? Math.round((overall.done / overall.total) * 100)
            : 0;
    const groupLabel = group ? planGroupName(group, locale) : "";

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={plan.title}
                crumbs={[
                    {
                        label: t("title"),
                        href: group
                            ? `/admin/plans?group=${group.id}`
                            : "/admin/plans",
                    },
                ]}
                description={
                    <>
                        {groupLabel} · {day(plan.starts_on)} –{" "}
                        {day(plan.ends_on)}
                        {owner && ` · ${t("owner", { name: owner })}`}
                    </>
                }
                actions={
                    <StatusBadge
                        domain="plan"
                        status={plan.status}
                        label={t(`status.${plan.status}`)}
                    />
                }
            />
            <Suspense>
                <DoneToast messages={{ added: t("done.added") }} />
            </Suspense>
            {group?.archived && (
                <p
                    role="note"
                    className="bg-warning-bg text-warning-fg rounded-md px-4 py-3"
                >
                    {t("archivedNote")}
                </p>
            )}
            {plan.description && (
                <p className="max-w-prose break-words whitespace-pre-line">
                    {plan.description}
                </p>
            )}
            {canEdit && (
                <PlanEditor
                    planId={plan.id}
                    version={plan.version}
                    defaults={{
                        groupId: plan.group_id,
                        title: plan.title,
                        description: plan.description ?? "",
                        startsOn: plan.starts_on,
                        endsOn: plan.ends_on,
                        ownerId: plan.owner_id ?? "",
                        status: plan.status as "active" | "done" | "cancelled",
                    }}
                    people={people.map((p) => ({
                        value: p.id,
                        label: p.fullName,
                    }))}
                />
            )}

            <section
                aria-labelledby="plan-progress"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4"
            >
                <h2
                    id="plan-progress"
                    className="font-heading text-xl font-semibold"
                >
                    {t("progressHeading")}
                </h2>
                <div className="flex flex-col gap-1.5">
                    <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={done}
                        aria-label={t("progressLabel", { title: plan.title })}
                        className="bg-surface-muted h-2 overflow-hidden rounded-full"
                    >
                        <div
                            className="bg-primary h-full rounded-full"
                            style={{ width: `${done}%` }}
                        />
                    </div>
                    <p className="text-sm">
                        {t("progress", {
                            done: overall?.done ?? 0,
                            total: overall?.total ?? 0,
                        })}
                        {(overall?.overdue ?? 0) > 0 && (
                            <span className="text-danger-fg font-semibold">
                                {" · "}
                                {t("overdue", { count: overall?.overdue ?? 0 })}
                            </span>
                        )}
                        {(overall?.blocked ?? 0) > 0 && (
                            <span className="text-warning-fg font-semibold">
                                {" · "}
                                {t("blocked", { count: overall?.blocked ?? 0 })}
                            </span>
                        )}
                    </p>
                </div>
                {perPerson.length > 0 && (
                    <ul
                        aria-label={t("perPerson")}
                        className="divide-line flex flex-col divide-y"
                    >
                        {perPerson.map((r) => (
                            <li
                                key={r.profile_id}
                                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                            >
                                <span className="font-medium">
                                    {r.full_name}
                                    {r.not_responsible && (
                                        <span className="text-warning-fg ml-2 font-semibold">
                                            <TriangleAlert
                                                aria-hidden
                                                className="inline size-4 align-text-bottom"
                                            />{" "}
                                            {t("task.notResponsible")}
                                        </span>
                                    )}
                                </span>
                                <span>
                                    {t("progress", {
                                        done: r.done,
                                        total: r.total,
                                    })}
                                    {r.overdue > 0 &&
                                        ` · ${t("overdue", { count: r.overdue })}`}
                                    {r.blocked > 0 &&
                                        ` · ${t("blocked", { count: r.blocked })}`}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <PlanBoard
                planId={plan.id}
                activities={activities.data.map((a) => ({
                    id: a.id,
                    title: a.title,
                    dueOn: a.due_on,
                    version: a.version,
                }))}
                tasks={tasks.data.map((task) => ({
                    id: task.id,
                    activityId: task.activity_id,
                    title: task.title,
                    description: task.description,
                    dueOn: task.due_on,
                    status: asStatus(task.status),
                    version: task.version,
                    overdue: task.overdue,
                    mine: task.mine,
                    noteCount: task.note_count,
                    assignees: (task.assignees as Assignee[] | null) ?? [],
                }))}
                people={people.map((p) => ({ value: p.id, label: p.fullName }))}
                canEdit={canEdit && !group?.archived}
            />
        </div>
    );
}
