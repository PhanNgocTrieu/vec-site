import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { removeLeader } from "../actions";
import { groupChoices, LEADER_COLUMNS, loadRoles } from "../data";
import { LeaderForm } from "../LeaderForm";
import { picOptions } from "../../plans/pic-options";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Leaders");
    return { title: t("editTitle") };
}

/** Change an appointment or take the person off the leader team (members.manage). */
export default async function LeaderPage({
    params,
}: PageProps<"/admin/leaders/[id]">) {
    await requirePermission("members.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Leaders");
    const locale = await getLocale();

    const supabase = await createClient();
    const [{ data: leader, error }, roles, groups, pics] = await Promise.all([
        supabase
            .from("leader_assignments")
            .select(LEADER_COLUMNS)
            .eq("id", id)
            .maybeSingle(),
        loadRoles(supabase, locale),
        groupChoices(supabase, locale),
        picOptions(supabase, locale),
    ]);
    if (error) throw error;
    if (!leader) notFound();
    const name = leader.people?.full_name ?? leader.person_other ?? "";

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={name}
                crumbs={[{ label: t("title"), href: "/admin/leaders" }]}
            />
            <FreshForm>
                <LeaderForm
                    leaderId={leader.id}
                    members={pics.members.map((m) => m.label)}
                    roles={roles.map((r) => ({ value: r.id, label: r.name }))}
                    groups={groups}
                    defaults={{
                        person: name,
                        roleId: leader.role_id,
                        title: leader.title ?? "",
                        groupId: leader.group_id ?? "",
                        startedOn: leader.started_on ?? "",
                    }}
                />
            </FreshForm>
            <section
                aria-labelledby="remove-leader"
                className="border-line bg-surface rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="remove-leader"
                    className="text-heading text-xl font-semibold"
                >
                    {t("removeHeading")}
                </h2>
                <p className="text-ink-muted text-sm">{t("removeHint")}</p>
                <ConfirmDelete
                    action={removeLeader.bind(null, leader.id)}
                    doneHref="/admin/leaders?done=removed"
                    buttonLabel={t("remove")}
                    title={t("confirmTitle", { name })}
                    text={t("confirmText")}
                    confirm={t("remove")}
                    cancel={t("cancel")}
                    errors={{
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                    size="lg"
                />
            </section>
        </section>
    );
}
