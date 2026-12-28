import { SlideMark } from "@/components/admin/TabMotion";
import { TabPanel } from "@/components/admin/TabPanel";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Plus, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    GROUP_ROLES,
    type GroupKind,
    type GroupRole,
} from "@/lib/validation/group";
import { cn } from "@/lib/utils";
import { FreshForm } from "@/components/admin/FreshForm";
import { GroupTable } from "./GroupTable";

type Named = { name_en: string | null; name_vi: string | null };

/** Where each kind of group is listed. */
export const GROUP_LIST_PATH: Record<GroupKind, string> = {
    small_group: "/admin/cell-groups",
    ministry: "/admin/departments",
};

/**
 * One kind of group: cell groups or departments, each a column with its people (GroupTable). Everyone with groups.view sees every group; groups.manage
 * adds one. Archived groups, which have no members, as cards on request
 * (?archived=1). Used by /admin/cell-groups and
 * /admin/departments.
 */
export async function GroupList({
    kind,
    archived,
}: {
    kind: GroupKind;
    archived: boolean;
}) {
    const user = await requirePermission("groups.view");
    const canManage = can(user, "groups.manage");
    const t = await getTranslations("Groups");
    const locale = await getLocale();
    const showArchived = archived;
    const path = GROUP_LIST_PATH[kind];
    const name = (row: Named | null) =>
        (locale === "vi"
            ? (row?.name_vi ?? row?.name_en)
            : (row?.name_en ?? row?.name_vi)) ?? "";

    const supabase = await createClient();
    let query = supabase
        .from("groups")
        .select("id, kind, name_en, name_vi, archived_at")
        .eq("kind", kind);
    query = showArchived
        ? query.not("archived_at", "is", null)
        : query.is("archived_at", null);
    const [{ data, error }, roster] = await Promise.all([
        query,
        // Names and roles through group_roster().
        supabase.rpc("group_roster"),
    ]);
    if (error) throw error;
    if (roster.error) throw roster.error;
    const current = roster.data.filter((m) => m.ended_on === null);
    const groups = data
        .map((g) => {
            const members = current
                .filter((m) => m.group_id === g.id)
                .map((m) => ({
                    personId: m.person_id,
                    fullName: m.full_name,
                    role: m.role as GroupRole,
                }))
                .sort(
                    (a, b) =>
                        GROUP_ROLES.indexOf(a.role) -
                            GROUP_ROLES.indexOf(b.role) ||
                        a.fullName.localeCompare(b.fullName, locale),
                );
            return { id: g.id, name: name(g), members };
        })
        .sort((a, b) => a.name.localeCompare(b.name, locale));

    const pill = (href: string, active: boolean, label: string) => (
        <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
                "relative isolate rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                active
                    ? "text-primary-foreground border-transparent"
                    : "border-line bg-surface hover:bg-surface-muted",
            )}
        >
            {active && (
                <SlideMark className="bg-primary -inset-px -z-10 h-[calc(100%+2px)] w-[calc(100%+2px)] rounded-full" />
            )}
            {label}
        </Link>
    );

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t(`listTitle.${kind}`)}
                description={
                    <span role="status">
                        {t("count", { count: groups.length })}
                    </span>
                }
                actions={
                    // New departments are added in Functions → Departments (spec 3.2).
                    canManage &&
                    kind === "small_group" && (
                        <Button asChild>
                            <Link href={`/admin/groups/new?kind=${kind}`}>
                                <Plus aria-hidden />
                                {t("addButton")}
                            </Link>
                        </Button>
                    )
                }
            />

            {canManage && kind === "ministry" && (
                <p className="text-ink-muted text-sm">
                    {t.rich("addInFunctions", {
                        link: (chunks) => (
                            <Link
                                href="/admin/functions/departments"
                                className="text-heading font-medium underline underline-offset-4"
                            >
                                {chunks}
                            </Link>
                        ),
                    })}
                </p>
            )}

            <nav
                data-slide-group
                aria-label={t("filter")}
                className="flex flex-wrap gap-2"
            >
                {pill(path, !showArchived, t("showCurrent"))}
                {pill(`${path}?archived=1`, showArchived, t("showArchived"))}
            </nav>

            <TabPanel key={showArchived ? "archived" : "current"}>
                {groups.length === 0 ? (
                    <div className="border-line bg-surface rounded-card border">
                        <EmptyState icon={UsersRound} title={t("empty")} />
                    </div>
                ) : !showArchived ? (
                    <FreshForm>
                        <GroupTable
                            title={t(`listTitle.${kind}`)}
                            groups={groups}
                            canManage={canManage}
                            linkProfiles={can(user, "members.view")}
                        />
                    </FreshForm>
                ) : (
                    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {groups.map((g) => (
                            <li
                                key={g.id}
                                data-group
                                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 text-sm transition-shadow hover:shadow-md"
                            >
                                <div className="flex items-start gap-3">
                                    <InitialsAvatar id={g.id} name={g.name} />
                                    <div className="flex min-w-0 flex-col">
                                        <Link
                                            href={`/admin/groups/${g.id}`}
                                            data-group-name
                                            className="text-heading font-semibold break-words underline-offset-4 hover:underline"
                                        >
                                            {g.name}
                                        </Link>
                                        <span className="text-ink-muted">
                                            {t("memberCount", {
                                                count: g.members.length,
                                            })}
                                        </span>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </TabPanel>
        </section>
    );
}
