import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pencil } from "lucide-react";
import { DoneToast } from "@/components/admin/DoneToast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/admin/PageHeader";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    GROUP_ROLES,
    type GroupKind,
    type GroupRole,
} from "@/lib/validation/group";
import { meetingOf } from "@/lib/members/group-schedule";
import { GROUP_LIST_PATH } from "../GroupList";
import { AddMemberButton, GroupMembers } from "./GroupMembers";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("detailTitle") };
}

/**
 * One group (owner, 2026-12-18): its information on top, the members table below, then
 * past members. groups.manage adds people ("Add member", a side panel), changes roles,
 * takes people out, and edits the details on their own page ("Edit information");
 * groups.view reads.
 */
export default async function GroupPage({
    params,
}: PageProps<"/admin/groups/[id]">) {
    const user = await requirePermission("groups.view");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Groups");
    const tm = await getTranslations("Members");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const canManage = can(user, "groups.manage");
    const { data: group, error } = await supabase
        .from("groups")
        .select(
            "id, kind, name_en, name_vi, description, archived_at, meeting_weekday, meeting_start, meeting_end",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!group) notFound();
    // Names and roles through group_roster().
    const { data: roster, error: rosterError } = await supabase.rpc(
        "group_roster",
        { p_group_id: id },
    );
    if (rosterError) throw rosterError;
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

    const leads = current.filter((m) => m.role === "lead");
    const archived = group.archived_at !== null;
    const info: { label: string; value: React.ReactNode; wide?: boolean }[] = [
        {
            label: t("fields.kind"),
            value: t(`kind.${group.kind as GroupKind}`),
        },
        {
            label: t("meeting.label"),
            value: meeting
                ? t("meeting.when", {
                      day: t(`meeting.weekdays.${meeting.weekday}`),
                      start: meeting.start,
                      end: meeting.end,
                  })
                : t("meeting.none"),
        },
        {
            label: t("info.memberCount"),
            value: t("memberCount", { count: current.length }),
        },
        {
            label: t("info.leads"),
            value: leads.length
                ? leads.map((m) => m.fullName).join(", ")
                : t("noLead"),
        },
        {
            label: t("fields.description"),
            value: group.description || t("info.noDescription"),
            wide: true,
        },
    ];

    return (
        <section className="flex flex-col gap-6">
            <Suspense>
                <DoneToast messages={{ saved: t("saved") }} />
            </Suspense>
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
                    canManage && (
                        <>
                            {!archived && (
                                <AddMemberButton
                                    groupId={group.id}
                                    members={current}
                                />
                            )}
                            <Button asChild variant="outline">
                                <Link href={`/admin/groups/${group.id}/edit`}>
                                    <Pencil aria-hidden />
                                    {t("editInfo")}
                                </Link>
                            </Button>
                        </>
                    )
                }
            />
            {archived && (
                <p className="bg-info-bg text-info-fg rounded-md p-3 text-sm">
                    {t("archivedNotice")}
                </p>
            )}
            {!archived && !hasLead && (
                <p
                    role="note"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t("noLeadWarning")}
                </p>
            )}

            <section
                aria-labelledby="information"
                className="border-line bg-surface rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="information"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {t("info.title")}
                </h2>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 xl:grid-cols-4">
                    {info.map((row) => (
                        <div
                            key={row.label}
                            data-info={row.label}
                            className={cn(
                                "flex min-w-0 flex-col gap-1",
                                row.wide && "col-span-2 xl:col-span-4",
                            )}
                        >
                            <dt className="text-ink-muted text-xs font-semibold tracking-wide uppercase">
                                {row.label}
                            </dt>
                            <dd className="text-ink break-words whitespace-pre-line">
                                {row.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            <FreshForm>
                <GroupMembers
                    groupId={group.id}
                    groupName={name}
                    members={current}
                    canManage={canManage}
                    linkProfiles={can(user, "members.view")}
                />
            </FreshForm>

            {past.length > 0 && (
                <section
                    aria-labelledby="history"
                    className="border-line bg-surface rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="history"
                        className="font-heading text-heading text-xl font-semibold"
                    >
                        {t("history")}
                    </h2>
                    <ul className="divide-line flex flex-col divide-y text-sm">
                        {past.map((m, i) => (
                            <li
                                key={`${m.person_id}-${i}`}
                                className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2"
                            >
                                <span className="font-medium">
                                    {m.full_name}
                                    <span className="text-ink-muted font-normal">
                                        {" · "}
                                        {tm(
                                            `groupRoles.${m.role as GroupRole}`,
                                        )}
                                    </span>
                                </span>
                                <span className="text-ink-muted tabular">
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
        </section>
    );
}
