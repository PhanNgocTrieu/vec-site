import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/PageHeader";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { can, requirePermission } from "@/lib/auth/permissions";
import { GroupComments } from "@/components/admin/groups/GroupComments";
import { groupComments } from "@/lib/members/group-comments";
import { createClient } from "@/lib/supabase/server";
import {
    GROUP_ROLES,
    type GroupKind,
    type GroupRole,
} from "@/lib/validation/group";
import { MyGroupMembers } from "./MyGroupMembers";
import { MY_GROUP_LIST_PATH } from "../MyGroupList";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MyGroups");
    return { title: t("groupTitle") };
}

/**
 * One of my groups (004 US10, plan D19): members with role, phone and email (RLS: the
 * people of the groups this person leads or deputizes). The lead adds and removes plain
 * members; a deputy views. Both read and write the group's comments (US12). Not my group
 * (any more) → not found.
 */
export default async function MyGroupPage({
    params,
    searchParams,
}: PageProps<"/admin/my-groups/[id]">) {
    const user = await requirePermission("my_groups.access");
    const { id } = await params;
    const { done } = await searchParams;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("MyGroups");
    const tg = await getTranslations("Groups");
    const tm = await getTranslations("Members");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: myRole, error: roleError } = await supabase.rpc(
        "my_group_role",
        { p_group_id: id },
    );
    if (roleError) throw roleError;
    if (myRole !== "lead" && myRole !== "deputy") notFound();

    const { data: group, error } = await supabase
        .from("groups")
        .select(
            "id, kind, name_en, name_vi, group_members (person_id, role, ended_on, people (full_name, phone, email))",
        )
        .eq("id", id)
        .is("group_members.ended_on", null)
        .maybeSingle();
    if (error) throw error;
    if (!group) notFound();
    const comments = await groupComments(supabase, id);
    const name =
        (locale === "vi"
            ? (group.name_vi ?? group.name_en)
            : (group.name_en ?? group.name_vi)) ?? "";
    const rank = (r: string) => GROUP_ROLES.indexOf(r as GroupRole);
    const members = group.group_members
        .filter((m) => m.people)
        .map((m) => ({
            personId: m.person_id,
            fullName: m.people!.full_name,
            role: m.role as GroupRole,
            phone: m.people!.phone,
            email: m.people!.email,
        }))
        .sort(
            (a, b) =>
                rank(a.role) - rank(b.role) ||
                a.fullName.localeCompare(b.fullName, locale),
        );

    return (
        <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-3">
                <PageHeader
                    title={name}
                    crumbs={[
                        {
                            label: t(`title.${group.kind as GroupKind}`),
                            href: MY_GROUP_LIST_PATH[group.kind as GroupKind],
                        },
                    ]}
                    description={
                        <>
                            {tg(`kind.${group.kind as GroupKind}`)}
                            {" · "}
                            {t("yourRole", {
                                role: tm(`groupRoles.${myRole}`),
                            })}
                        </>
                    }
                />
                {done === "sent" && (
                    <p
                        role="status"
                        className="bg-info-bg text-info-fg rounded-md p-3 text-sm"
                    >
                        {t("sent")}
                    </p>
                )}
                {myRole === "deputy" && (
                    <p className="bg-info-bg text-info-fg rounded-md p-3 text-sm">
                        {t("deputyNote")}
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
                <MyGroupMembers
                    groupId={group.id}
                    groupName={name}
                    members={members}
                    isLead={myRole === "lead"}
                    canSuggest={can(user, "member_changes.request")}
                />
            </section>
            {comments && (
                <GroupComments
                    groupId={group.id}
                    comments={comments}
                    closed={false}
                />
            )}
        </section>
    );
}
