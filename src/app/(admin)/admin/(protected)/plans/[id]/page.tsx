import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatPlanTime } from "@/lib/plans/format";
import { STATUS_TONE, type TaskStatus } from "@/lib/plans/progress";
import { createClient } from "@/lib/supabase/server";
import { deletePlan } from "../actions";
import {
    PLAN_COLUMNS,
    picChoices,
    planCategories,
    taskViews,
    type PlanRow,
} from "../data";
import { ProgramFrame } from "../ProgramFrame";
import { PlanStatus } from "../PlanStatus";
import { TaskList } from "../TaskList";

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
 * One plan (plans.view): its details, and its tasks with their PIC, status, notes and
 * subtasks. plans.manage edits the plan and its tasks; a task's PIC works on their own.
 * Once it is done, only its status changes.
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
    const [plan, views, pics, categories] = await Promise.all([
        supabase.from("plans").select(PLAN_COLUMNS).eq("id", id).maybeSingle(),
        taskViews(supabase, id, locale),
        picChoices(supabase),
        planCategories(supabase, locale),
    ]);
    if (plan.error) throw plan.error;
    if (!plan.data) notFound();
    const row = plan.data as PlanRow;

    const status = row.status as TaskStatus;
    // Done: nothing changes until the status goes back (decision 84).
    const locked = status === "done";
    const canEdit = canManage && !locked;
    const title = row.title;
    const description = row.description ?? "";
    const category = categories.find((c) => c.value === row.category_id);
    const pic = pics.find((p) => p.value === row.pic_id);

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
                        <div className="flex flex-wrap items-center gap-2">
                            {canEdit && (
                                <Button asChild variant="outline">
                                    <Link href={`/admin/plans/${row.id}/edit`}>
                                        {t("edit")}
                                    </Link>
                                </Button>
                            )}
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
                        </div>
                    )
                }
            />
            {locked && (
                <p
                    data-plan-locked
                    className="bg-success-bg text-success-fg rounded-card flex items-center gap-2 p-4 text-sm"
                >
                    <Lock aria-hidden className="size-4 shrink-0" />
                    {t(canManage ? "locked" : "lockedReadOnly")}
                </p>
            )}
            <section
                aria-labelledby="plan-purpose"
                className="grid gap-4 md:grid-cols-2"
            >
                <h2 id="plan-purpose" className="sr-only">
                    {t("purposeTitle")}
                </h2>
                {(["situation", "goal"] as const).map((key) => (
                    <div
                        key={key}
                        data-purpose={key}
                        className="border-line bg-surface rounded-card flex flex-col gap-2 border p-4 md:p-6"
                    >
                        <h3 className="text-heading text-lg font-semibold">
                            {t(`fields.${key}`)}
                        </h3>
                        <p className="text-sm whitespace-pre-wrap">
                            {row[key] || "-"}
                        </p>
                    </div>
                ))}
            </section>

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
                    <dt className="text-ink-muted">{t("columns.status")}</dt>
                    <dd>
                        {canManage ? (
                            <PlanStatus
                                id={row.id}
                                title={title}
                                status={status}
                            />
                        ) : (
                            <StatusBadge
                                tone={STATUS_TONE[status]}
                                label={t(`status.${status}`)}
                            />
                        )}
                    </dd>
                    <dt className="text-ink-muted">{t("fields.startsAt")}</dt>
                    <dd>{formatPlanTime(row.starts_at, locale)}</dd>
                    <dt className="text-ink-muted">{t("fields.endsAt")}</dt>
                    <dd>{formatPlanTime(row.ends_at, locale)}</dd>
                    {category && (
                        <>
                            <dt className="text-ink-muted">
                                {t("fields.categoryId")}
                            </dt>
                            <dd>{category.label}</dd>
                        </>
                    )}
                    {pic && (
                        <>
                            <dt className="text-ink-muted">
                                {t("fields.picId")}
                            </dt>
                            <dd>{pic.label}</dd>
                        </>
                    )}
                    {row.object && (
                        <>
                            <dt className="text-ink-muted">
                                {t("fields.object")}
                            </dt>
                            <dd>{row.object}</dd>
                        </>
                    )}
                    {row.address && (
                        <>
                            <dt className="text-ink-muted">
                                {t("fields.address")}
                            </dt>
                            <dd>{row.address}</dd>
                        </>
                    )}
                </dl>
                <p className="text-sm whitespace-pre-wrap">
                    {description || t("noDescription")}
                </p>
            </section>

            <FreshForm>
                <ProgramFrame
                    supabase={supabase}
                    plan={row}
                    pics={pics}
                    canManage={canEdit}
                />
            </FreshForm>

            <div className="flex flex-col gap-4">
                <FreshForm>
                    <TaskList
                        supabase={supabase}
                        planId={row.id}
                        tasks={views}
                        canManage={canEdit}
                        userId={locked ? null : user.id}
                    />
                </FreshForm>
            </div>
        </div>
    );
}
