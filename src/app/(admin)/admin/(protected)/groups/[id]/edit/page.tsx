import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { meetingOf } from "@/lib/members/group-schedule";
import { createClient } from "@/lib/supabase/server";
import type { GroupKind } from "@/lib/validation/group";
import { GroupForm } from "../../GroupForm";
import { GROUP_LIST_PATH } from "../../GroupList";
import { GroupArchive } from "../GroupMembers";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("editInfo") };
}

/**
 * "Edit information" of a group (owner, 2026-12-18): names, description, meeting time,
 * and archiving. Saving goes back to the group page.
 */
export default async function EditGroupPage({
    params,
}: PageProps<"/admin/groups/[id]/edit">) {
    await requirePermission("groups.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Groups");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: group, error } = await supabase
        .from("groups")
        .select(
            "id, kind, name_en, name_vi, description, archived_at, meeting_weekday, meeting_start, meeting_end",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!group) notFound();
    // Current members, through group_roster() like the group page.
    const { data: roster, error: rosterError } = await supabase.rpc(
        "group_roster",
        { p_group_id: id },
    );
    if (rosterError) throw rosterError;
    const count = roster.filter((m) => m.ended_on === null).length;
    const name =
        (locale === "vi"
            ? (group.name_vi ?? group.name_en)
            : (group.name_en ?? group.name_vi)) ?? "";
    const meeting = meetingOf(group);
    const kind = group.kind as GroupKind;

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editInfo")}
                crumbs={[
                    {
                        label: t(`listTitle.${kind}`),
                        href: GROUP_LIST_PATH[kind],
                    },
                    { label: name, href: `/admin/groups/${group.id}` },
                ]}
            />
            <section
                aria-labelledby="details"
                className="border-line bg-surface rounded-card flex max-w-3xl flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="details"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {t("details")}
                </h2>
                <FreshForm>
                    <GroupForm
                        groupId={group.id}
                        defaults={{
                            kind,
                            nameEn: group.name_en ?? "",
                            nameVi: group.name_vi ?? "",
                            description: group.description ?? "",
                            meetingWeekday:
                                meeting === null ? "" : String(meeting.weekday),
                            meetingStart: meeting?.start ?? "",
                            meetingEnd: meeting?.end ?? "",
                        }}
                    />
                </FreshForm>
            </section>
            <section
                aria-labelledby="archive"
                className="border-line bg-surface rounded-card flex max-w-3xl flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="archive"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {t("archiveHeading")}
                </h2>
                <GroupArchive
                    groupId={group.id}
                    archived={group.archived_at !== null}
                    hasMembers={count > 0}
                />
            </section>
        </section>
    );
}
