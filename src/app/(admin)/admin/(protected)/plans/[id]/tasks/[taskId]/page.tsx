import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { memberChoices, picChoices, taskViews } from "../../../data";
import { TaskCard } from "../../../Tasks";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("task.detailTitle") };
}

/**
 * One task of a plan (plans.view): its PIC, progress, notes and subtasks. plans.manage edits
 * it; its PIC works on it (spec decisions 29-31).
 */
export default async function TaskPage({
    params,
    searchParams,
}: PageProps<"/admin/plans/[id]/tasks/[taskId]">) {
    const user = await requirePermission("plans.view");
    const canManage = can(user, "plans.manage");
    const { id, taskId } = await params;
    const startEditing = (await searchParams).edit === "1";
    if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(taskId).success)
        notFound();
    const t = await getTranslations("Plans");

    const supabase = await createClient();
    const [plan, views, pics, members] = await Promise.all([
        supabase.from("plans").select("id, title").eq("id", id).maybeSingle(),
        taskViews(supabase, id, taskId),
        picChoices(supabase),
        memberChoices(supabase),
    ]);
    if (plan.error) throw plan.error;
    const task = views[0];
    if (!plan.data || !task) notFound();
    const title = plan.data.title;

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast messages={{ saved: t("done.saved") }} />
            </Suspense>
            <PageHeader
                title={task.title}
                crumbs={[
                    { label: t("title"), href: "/admin/plans" },
                    { label: title, href: `/admin/plans/${id}` },
                ]}
            />
            <TaskCard
                task={task}
                canManage={canManage}
                canWork={canManage || task.picId === user.id}
                pics={pics}
                members={members}
                afterDeleteHref={`/admin/plans/${id}`}
                startEditing={canManage && startEditing}
            />
        </div>
    );
}
