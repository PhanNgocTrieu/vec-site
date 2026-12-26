import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UsersRound } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { PersonCell } from "@/components/admin/PersonCell";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { picOptions } from "../plans/pic-options";
import { groupChoices, LEADER_COLUMNS, loadRoles } from "./data";
import { AddLeader } from "./LeaderForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Leaders");
    return { title: t("title") };
}

/**
 * Management → Leader Team (spec 3.2, decision 20): members appointed to a role, by role,
 * with their title and the department or cell group they lead. Information only: admin
 * permissions stay in Settings → Users. members.manage appoints and edits; members.view
 * reads.
 */
export default async function LeadersPage() {
    const user = await requirePermission("members.view");
    const canManage = can(user, "members.manage");
    const t = await getTranslations("Leaders");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const [roles, assignments, groups, members] = await Promise.all([
        loadRoles(supabase, locale),
        supabase.from("leader_assignments").select(LEADER_COLUMNS),
        canManage ? groupChoices(supabase, locale) : [],
        canManage
            ? picOptions(supabase, locale).then((o) =>
                  o.members.map((m) => m.label),
              )
            : [],
    ]);
    if (assignments.error) throw assignments.error;
    const groupName = (g: { name_en: string | null; name_vi: string | null }) =>
        (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ??
        "";
    const byRole = roles.map((role) => ({
        ...role,
        people: assignments.data
            .filter((a) => a.role_id === role.id)
            .map((a) => ({
                ...a,
                name: a.people?.full_name ?? a.person_other ?? "",
            }))
            .sort((a, b) => a.name.localeCompare(b.name, locale)),
    }));
    const total = assignments.data.length;

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{ added: t("added"), removed: t("removed") }}
                />
            </Suspense>
            <PageHeader title={t("title")} description={t("intro")} />

            {canManage && roles.length > 0 && (
                <div className="max-w-2xl">
                    <AddLeader
                        members={members}
                        roles={roles.map((r) => ({
                            value: r.id,
                            label: r.name,
                        }))}
                        groups={groups}
                    />
                </div>
            )}

            {total === 0 && (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState
                        icon={UsersRound}
                        title={t("empty")}
                        body={canManage ? t("emptyBody") : undefined}
                    />
                </div>
            )}

            {byRole
                .filter((r) => r.people.length > 0)
                .map((role) => (
                    <section
                        key={role.id}
                        aria-labelledby={`role-${role.id}`}
                        data-leader-role
                        className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 md:p-6"
                    >
                        <div className="flex flex-col gap-1">
                            <h2
                                id={`role-${role.id}`}
                                className="font-heading text-heading text-xl font-semibold"
                            >
                                {role.name}
                            </h2>
                            {role.description && (
                                <p className="text-ink-muted text-sm">
                                    {role.description}
                                </p>
                            )}
                        </div>
                        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            {role.people.map((a) => (
                                <li
                                    key={a.id}
                                    data-leader
                                    className="border-line flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                                >
                                    <PersonCell
                                        id={a.person_id ?? a.id}
                                        name={a.name}
                                        href={
                                            a.person_id
                                                ? `/admin/people/${a.person_id}`
                                                : undefined
                                        }
                                        sub={[
                                            a.title,
                                            a.groups && groupName(a.groups),
                                            a.started_on &&
                                                t("since", {
                                                    date: format.dateTime(
                                                        new Date(
                                                            `${a.started_on}T00:00:00Z`,
                                                        ),
                                                        {
                                                            dateStyle: "medium",
                                                            timeZone: "UTC",
                                                        },
                                                    ),
                                                }),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    />
                                    {canManage && (
                                        <Button
                                            asChild
                                            variant="ghost"
                                            size="sm"
                                        >
                                            <Link
                                                href={`/admin/leaders/${a.id}`}
                                                aria-label={t("editLabel", {
                                                    name: a.name,
                                                })}
                                            >
                                                {t("edit")}
                                            </Link>
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
        </div>
    );
}
