import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Plus, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { GROUP_PAGE_PERMISSIONS } from "@/lib/members/access";
import { createClient } from "@/lib/supabase/server";
import {
    groupLimitNames,
    type GroupLimitGroup,
    type GroupLimitRule,
} from "@/lib/members/group-limits";
import type { GroupKind } from "@/lib/validation/group";
import { cn } from "@/lib/utils";

type Named = { name_en: string | null; name_vi: string | null };

/** The database's rule names (group_limit_violations()) and the kinds they belong to. */
const VIOLATION_RULES: Record<
    string,
    { rule: GroupLimitRule; kind: GroupKind }
> = {
    small_group: { rule: "smallGroup", kind: "small_group" },
    ministry: { rule: "ministry", kind: "ministry" },
    ministry_lead: { rule: "ministryLead", kind: "ministry" },
};

/** Where each kind of group is listed (plan D27). */
export const GROUP_LIST_PATH: Record<GroupKind, string> = {
    small_group: "/admin/cell-groups",
    ministry: "/admin/departments",
};

/**
 * One kind of group (004 US5, US13): cell groups or departments, with member count, lead
 * names and a warning when a group has no lead. Everyone with groups.view or groups.manage
 * sees every group (group leads read-only, plan D24). Archived groups on request
 * (?archived=1). Used by /admin/cell-groups and /admin/departments.
 */
export async function GroupList({
    kind,
    archived,
}: {
    kind: GroupKind;
    archived: boolean;
}) {
    const user = await requireAnyPermission(GROUP_PAGE_PERMISSIONS);
    const canManage = can(user, "groups.manage");
    const t = await getTranslations("Groups");
    const tm = await getTranslations("Members");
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
        // Names and roles through group_roster(): group leads may not read other groups'
        // people records (plan D24).
        supabase.rpc("group_roster"),
    ]);
    if (error) throw error;
    if (roster.error) throw roster.error;
    // People over the group limits from before they applied (004 v1.6, plan D33), for
    // those who manage every group.
    const violations = canManage ? await limitViolations(kind) : [];
    const linkProfiles = can(user, "members.view");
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
        .sort((a, b) => name(a).localeCompare(name(b), locale));

    const pill = (href: string, active: boolean, label: string) => (
        <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
                "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                active
                    ? "bg-primary text-primary-foreground border-transparent"
                    : "border-line bg-surface hover:bg-surface-muted",
            )}
        >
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
                    canManage && (
                        <Button asChild>
                            <Link href={`/admin/groups/new?kind=${kind}`}>
                                <Plus aria-hidden />
                                {t("addButton")}
                            </Link>
                        </Button>
                    )
                }
            />

            <nav aria-label={t("filter")} className="flex flex-wrap gap-2">
                {pill(path, !showArchived, t("showCurrent"))}
                {pill(`${path}?archived=1`, showArchived, t("showArchived"))}
            </nav>

            {violations.length > 0 && (
                <section
                    aria-labelledby="limit-violations"
                    data-limit-violations
                    className="bg-warning-bg text-warning-fg rounded-card flex flex-col gap-2 p-4 text-sm"
                >
                    <h2 id="limit-violations" className="font-semibold">
                        {t("limitViolations.title")}
                    </h2>
                    <p>{t("limitViolations.description")}</p>
                    <ul className="flex list-disc flex-col gap-1 pl-5">
                        {violations.map((v) => (
                            <li key={`${v.personId}-${v.rule}`}>
                                {linkProfiles ? (
                                    <Link
                                        href={`/admin/people/${v.personId}`}
                                        className="font-medium underline underline-offset-4"
                                    >
                                        {v.fullName}
                                    </Link>
                                ) : (
                                    <span className="font-medium">
                                        {v.fullName}
                                    </span>
                                )}
                                : {t(`limitViolations.rule.${v.rule}`)} (
                                {groupLimitNames(v.groups, locale)})
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {groups.length === 0 ? (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState icon={UsersRound} title={t("empty")} />
                </div>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {groups.map((g) => (
                        <li
                            key={g.id}
                            data-group
                            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 text-sm transition-shadow hover:shadow-md"
                        >
                            <div className="flex items-start gap-3">
                                <InitialsAvatar id={g.id} name={name(g)} />
                                <div className="flex min-w-0 flex-col">
                                    <Link
                                        href={`/admin/groups/${g.id}`}
                                        data-group-name
                                        className="text-heading font-semibold break-words underline-offset-4 hover:underline"
                                    >
                                        {name(g)}
                                    </Link>
                                    <span className="text-ink-muted">
                                        {t("memberCount", {
                                            count: g.memberCount,
                                        })}
                                    </span>
                                </div>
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
                                        className="text-danger-fg font-medium"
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

type Violation = {
    personId: string;
    fullName: string;
    rule: GroupLimitRule;
    groups: GroupLimitGroup[];
};

/** People whose groups of this kind break the limits (group_limit_violations()). */
async function limitViolations(kind: GroupKind): Promise<Violation[]> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("group_limit_violations");
    if (error) throw error;
    return data.flatMap((row) => {
        const known = VIOLATION_RULES[row.rule];
        if (!known || known.kind !== kind) return [];
        const groups = Array.isArray(row.groups)
            ? (row.groups as GroupLimitGroup[])
            : [];
        return [
            {
                personId: row.person_id,
                fullName: row.full_name,
                rule: known.rule,
                groups,
            },
        ];
    });
}
