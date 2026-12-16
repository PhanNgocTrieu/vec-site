import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardPen } from "lucide-react";
import { PageHeader } from "@/components/admin/PageHeader";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { GROUP_PAGE_PERMISSIONS } from "@/lib/members/access";
import { groupComments } from "@/lib/members/group-comments";
import { canEditGroup } from "@/lib/members/group-scope";
import { createClient } from "@/lib/supabase/server";
import {
    GROUP_ROLES,
    type GroupKind,
    type GroupRole,
} from "@/lib/validation/group";
import { Button } from "@/components/ui/button";
import { GroupComments } from "@/components/admin/groups/GroupComments";
import { meetingOf } from "@/lib/members/group-schedule";
import { planGroups } from "@/lib/ministries/data";
import { GroupForm } from "../GroupForm";
import { GROUP_LIST_PATH } from "../GroupList";
import { GroupArchive, GroupMembers } from "./GroupMembers";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("detailTitle") };
}

/**
 * One group (004 US5): its current members by role, a warning without a lead, past
 * members. Whoever may edit it (plan D17: groups.manage, or Core Team for the ministries
 * reporting to them) adds people, changes roles, takes people out, edits and archives;
 * only groups.manage changes its kind. Group leads view it read-only (plan D24). Its
 * commenters (D21) see the comment thread.
 */
export default async function GroupPage({
    params,
}: PageProps<"/admin/groups/[id]">) {
    const user = await requireAnyPermission(GROUP_PAGE_PERMISSIONS);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Groups");
    const tm = await getTranslations("Members");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const canManage = await canEditGroup(supabase, id);
    const { data: group, error } = await supabase
        .from("groups")
        .select(
            "id, kind, name_en, name_vi, description, archived_at, meeting_weekday, meeting_start, meeting_end",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!group) notFound();
    // Names and roles through group_roster(): group leads may not read other groups'
    // people records (plan D24).
    const { data: roster, error: rosterError } = await supabase.rpc(
        "group_roster",
        { p_group_id: id },
    );
    if (rosterError) throw rosterError;
    const comments = await groupComments(supabase, id);
    // The Plans link shows where the user reads this group's plans (009 US3).
    const seesPlans = (await planGroups(supabase, locale)).some(
        (g) => g.id === id,
    );
    const tp = await getTranslations("Plans");
    const name =
        (locale === "vi"
            ? (group.name_vi ?? group.name_en)
            : (group.name_en ?? group.name_vi)) ?? "";
    const rank = (r: string) => GROUP_ROLES.indexOf(r as GroupRole);
    const byName = (a: string, b: string) => a.localeCompare(b, locale);
    const current = roster
        .filter((m) => m.ended_on === null)
        .map((m) => ({
            personId: m.person_id,
            fullName: m.full_name,
            role: m.role as GroupRole,
            startedOn: m.started_on,
        }))
        .sort(
            (a, b) =>
                rank(a.role) - rank(b.role) || byName(a.fullName, b.fullName),
        );
    const past = roster
        .filter((m) => m.ended_on !== null)
        .sort((a, b) => b.ended_on!.localeCompare(a.ended_on!));
    const hasLead = current.some((m) => m.role === "lead");
    const meeting = meetingOf(group);
    const date = (value: string) =>
        // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
        format.dateTime(new Date(`${value}T12:00:00Z`), {
            dateStyle: "medium",
        });

    return (
        <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-3">
                <PageHeader
                    title={name}
                    crumbs={[
                        {
                            label: t(`listTitle.${group.kind as GroupKind}`),
                            href: GROUP_LIST_PATH[group.kind as GroupKind],
                        },
                    ]}
                    description={t(`kind.${group.kind as GroupKind}`)}
                    actions={
                        seesPlans && (
                            <Button asChild variant="outline">
                                <Link href={`/admin/plans?group=${group.id}`}>
                                    <ClipboardPen aria-hidden />
                                    {tp("groupLink")}
                                </Link>
                            </Button>
                        )
                    }
                />
                {meeting && (
                    <p data-meeting className="text-sm">
                        <span className="font-medium">
                            {t("meeting.label")}:
                        </span>{" "}
                        {t("meeting.when", {
                            day: t(`meeting.weekdays.${meeting.weekday}`),
                            start: meeting.start,
                            end: meeting.end,
                        })}
                    </p>
                )}
                {group.description && (
                    <p className="max-w-prose text-sm whitespace-pre-line">
                        {group.description}
                    </p>
                )}
                {group.archived_at && (
                    <p className="bg-info-bg text-info-fg rounded-md p-3 text-sm">
                        {t("archivedNotice")}
                    </p>
                )}
                {!group.archived_at && !hasLead && (
                    <p
                        role="note"
                        className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                    >
                        {t("noLeadWarning")}
                    </p>
                )}
            </div>

            <section
                aria-labelledby="members"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2 id="members" className="text-heading text-xl font-semibold">
                    {t("members")}
                </h2>
                <GroupMembers
                    groupId={group.id}
                    groupName={name}
                    members={current}
                    canManage={canManage}
                    linkProfiles={can(user, "members.view")}
                    archived={group.archived_at !== null}
                />
            </section>

            {past.length > 0 && (
                <section
                    aria-labelledby="history"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="history"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("history")}
                    </h2>
                    <ul className="flex flex-col gap-1 text-sm">
                        {past.map((m, i) => (
                            <li key={`${m.person_id}-${i}`}>
                                {m.full_name}
                                <span className="text-muted-foreground">
                                    {" · "}
                                    {tm(`groupRoles.${m.role as GroupRole}`)}
                                    {" · "}
                                    {t("period", {
                                        from: date(m.started_on),
                                        to: date(m.ended_on!),
                                    })}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {comments && (
                <GroupComments
                    groupId={group.id}
                    comments={comments}
                    closed={group.archived_at !== null}
                />
            )}

            {canManage && (
                <section
                    aria-labelledby="details"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="details"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("details")}
                    </h2>
                    <GroupForm
                        groupId={group.id}
                        canChangeKind={can(user, "groups.manage")}
                        defaults={{
                            kind: group.kind as GroupKind,
                            nameEn: group.name_en ?? "",
                            nameVi: group.name_vi ?? "",
                            description: group.description ?? "",
                            meetingWeekday:
                                meeting === null ? "" : String(meeting.weekday),
                            meetingStart: meeting?.start ?? "",
                            meetingEnd: meeting?.end ?? "",
                        }}
                    />
                    <GroupArchive
                        groupId={group.id}
                        archived={group.archived_at !== null}
                        hasMembers={current.length > 0}
                    />
                </section>
            )}
        </section>
    );
}
