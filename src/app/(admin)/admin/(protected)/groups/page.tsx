import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { GROUP_PAGE_PERMISSIONS } from "@/lib/members/access";
import { createClient } from "@/lib/supabase/server";
import { GROUP_KINDS, type GroupKind } from "@/lib/validation/group";
import { cn } from "@/lib/utils";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("title") };
}

type Named = { name_en: string | null; name_vi: string | null };

/**
 * Ministries and small groups (004 US5): filter by kind, member count, lead names, a
 * warning when a group has no lead. Everyone with groups.view or groups.manage sees every
 * group (group leads read-only, plan D24). Archived groups on request (?archived=1).
 */
export default async function GroupsPage({
    searchParams,
}: PageProps<"/admin/groups">) {
    const user = await requireAnyPermission(GROUP_PAGE_PERMISSIONS);
    const canManage = can(user, "groups.manage");
    const t = await getTranslations("Groups");
    const tm = await getTranslations("Members");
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
    const [{ data, error }, roster] = await Promise.all([
        query,
        // Names and roles through group_roster(): group leads may not read other groups'
        // people records (plan D24).
        supabase.rpc("group_roster"),
    ]);
    if (error) throw error;
    if (roster.error) throw roster.error;
    const current = roster.data.filter((m) => m.ended_on === null);
    const groups = data
        .map((g) => {
            const members = current.filter((m) => m.group_id === g.id);
            return {
                ...g,
                memberCount: members.length,
                leads: members
                    .filter((m) => m.role === "lead")
                    .map((m) => m.full_name)
                    .sort((a, b) => a.localeCompare(b, locale)),
            };
        })
        .sort((a, b) =>
            a.kind === b.kind
                ? name(a).localeCompare(name(b), locale)
                : a.kind.localeCompare(b.kind),
        );

    const filterHref = (next: { kind?: GroupKind; archived?: boolean }) => {
        const q = new URLSearchParams();
        if (next.kind) q.set("kind", next.kind);
        if (next.archived) q.set("archived", "1");
        const s = q.toString();
        return s ? `/admin/groups?${s}` : "/admin/groups";
    };
    const pill = (href: string, active: boolean, label: string) => (
        <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
                "rounded-full border px-3 py-1.5 text-sm",
                active
                    ? "bg-brand-navy text-primary-foreground border-transparent"
                    : "hover:bg-muted",
            )}
        >
            {label}
        </Link>
    );

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                        {t("title")}
                    </h1>
                    <p className="text-muted-foreground text-sm" role="status">
                        {t("count", { count: groups.length })}
                    </p>
                </div>
                {canManage && (
                    <Button asChild size="lg" className="h-10 px-4">
                        <Link href="/admin/groups/new">{t("addButton")}</Link>
                    </Button>
                )}
            </div>

            <nav aria-label={t("filter")} className="flex flex-wrap gap-2">
                {pill(
                    filterHref({ archived: showArchived }),
                    !kind,
                    t("allKinds"),
                )}
                {GROUP_KINDS.map((k) =>
                    pill(
                        filterHref({ kind: k, archived: showArchived }),
                        kind === k,
                        t(`kindPlural.${k}`),
                    ),
                )}
                {pill(
                    filterHref({ kind, archived: !showArchived }),
                    showArchived,
                    t("showArchived"),
                )}
            </nav>

            {groups.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {t("empty")}
                </p>
            ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                    {groups.map((g) => (
                        <li key={g.id} data-group className="p-3 text-sm">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <Link
                                    href={`/admin/groups/${g.id}`}
                                    data-group-name
                                    className="font-medium underline-offset-4 hover:underline"
                                >
                                    {name(g)}
                                </Link>
                                <span className="text-muted-foreground">
                                    {t(`kind.${g.kind as GroupKind}`)}
                                    {" · "}
                                    {t("memberCount", {
                                        count: g.memberCount,
                                    })}
                                </span>
                            </div>
                            {g.leads.length > 0 ? (
                                <p>
                                    {tm("groupRoles.lead")}:{" "}
                                    {g.leads.join(", ")}
                                </p>
                            ) : (
                                !g.archived_at && (
                                    <p
                                        data-no-lead
                                        className="text-destructive"
                                    >
                                        {t("noLead")}
                                    </p>
                                )
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
