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
import { peopleChoices } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import {
    GROUP_KINDS,
    GROUP_ROLES,
    type GroupKind,
    type GroupRole,
} from "@/lib/validation/group";
import { cn } from "@/lib/utils";
import { DoneToast } from "@/components/admin/DoneToast";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FreshForm } from "@/components/admin/FreshForm";
import { GroupTable } from "./GroupTable";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("title") };
}

type Named = { name_en: string | null; name_vi: string | null };

/** The list with these filters; the defaults stay out of the address. */
function listHref(kind: GroupKind | undefined, archived: boolean): string {
    const params = new URLSearchParams();
    if (kind) params.set("kind", kind);
    if (archived) params.set("archived", "1");
    const query = params.toString();
    return query ? `/admin/groups?${query}` : "/admin/groups";
}

/**
 * Ministries (3.2, decision 86): departments and cell groups in one list, each a column
 * with its kind and its people (GroupTable), departments first. ?kind= keeps one kind.
 * Everyone with groups.view sees every group; groups.manage adds one. Archived groups,
 * which have no members, as cards on request (?archived=1).
 */
export default async function GroupsPage({
    searchParams,
}: PageProps<"/admin/groups">) {
    const user = await requirePermission("groups.view");
    const canManage = can(user, "groups.manage");
    const t = await getTranslations("Groups");
    const locale = await getLocale();
    const params = await searchParams;
    const kind = GROUP_KINDS.find((k) => k === params.kind);
    const showArchived = params.archived === "1";
    const name = (row: Named | null) =>
        (locale === "vi"
            ? (row?.name_vi ?? row?.name_en)
            : (row?.name_en ?? row?.name_vi)) ?? "";

    const supabase = await createClient();
    let query = supabase
        .from("groups")
        .select("id, kind, name_en, name_vi, archived_at");
    if (kind) query = query.eq("kind", kind);
    query = showArchived
        ? query.not("archived_at", "is", null)
        : query.is("archived_at", null);
    const [{ data, error }, roster, people] = await Promise.all([
        query,
        // Names and roles through group_roster().
        supabase.rpc("group_roster"),
        canManage ? peopleChoices(supabase) : [],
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
            return {
                id: g.id,
                kind: g.kind as GroupKind,
                name: name(g),
                members,
            };
        })
        .sort(
            (a, b) =>
                GROUP_KINDS.indexOf(a.kind) - GROUP_KINDS.indexOf(b.kind) ||
                a.name.localeCompare(b.name, locale),
        );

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
            <Suspense>
                <DoneToast messages={{ deleted: t("delete.done") }} />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={
                    <span role="status">
                        {t("count", { count: groups.length })}
                    </span>
                }
                actions={
                    canManage && (
                        <Button asChild>
                            <Link
                                href={`/admin/groups/new${kind ? `?kind=${kind}` : ""}`}
                            >
                                <Plus aria-hidden />
                                {t("addButton")}
                            </Link>
                        </Button>
                    )
                }
            />

            <div className="flex flex-wrap gap-x-6 gap-y-3">
                <nav
                    data-slide-group
                    aria-label={t("kindFilter.label")}
                    className="flex flex-wrap gap-2"
                >
                    {pill(
                        listHref(undefined, showArchived),
                        !kind,
                        t("kindFilter.all"),
                    )}
                    {GROUP_KINDS.map((k) =>
                        pill(
                            listHref(k, showArchived),
                            kind === k,
                            t(`kindFilter.${k}`),
                        ),
                    )}
                </nav>
                <nav
                    data-slide-group
                    aria-label={t("filter")}
                    className="flex flex-wrap gap-2"
                >
                    {pill(
                        listHref(kind, false),
                        !showArchived,
                        t("showCurrent"),
                    )}
                    {pill(
                        listHref(kind, true),
                        showArchived,
                        t("showArchived"),
                    )}
                </nav>
            </div>

            <TabPanel key={`${kind ?? "all"}-${showArchived}`}>
                {groups.length === 0 ? (
                    <div className="border-line bg-surface rounded-card border">
                        <EmptyState icon={UsersRound} title={t("empty")} />
                    </div>
                ) : !showArchived ? (
                    <FreshForm>
                        <GroupTable
                            title={t("title")}
                            groups={groups}
                            canManage={canManage}
                            people={people}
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
                                            {t(`kind.${g.kind}`)}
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
