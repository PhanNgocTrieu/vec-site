import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import {
    Contact,
    UserPlus,
    UserRound,
    UsersRound,
    UserRoundPlus,
} from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import {
    QuickActions,
    type QuickAction,
} from "@/components/admin/QuickActions";
import { StatCard } from "@/components/admin/StatCard";
import { can, requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Admin");
    return { title: t("dashboardTitle") };
}

/** Morning, afternoon or evening in Vietnam, where the church meets. */
function partOfDay(now: Date): "morning" | "afternoon" | "evening" {
    const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
            hour: "numeric",
            hourCycle: "h23",
            timeZone: "Asia/Ho_Chi_Minh",
        }).format(now),
    );
    return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

/** A count, or null when it failed: the card is then left out, the page still shows. */
async function count(
    label: string,
    query: PromiseLike<{
        count: number | null;
        error: { code?: string } | null;
    }>,
): Promise<number | null> {
    const { count: n, error } = await query;
    if (error) {
        console.error(`Dashboard ${label} count failed:`, error.code);
        return null;
    }
    return n;
}

/**
 * Dashboard: a greeting, figures the user may see (each read through the same RLS as its
 * list page) and shortcuts filtered by permission.
 */
export default async function AdminHome() {
    const user = await requireActiveUser();
    const t = await getTranslations("Dashboard");
    const tAdmin = await getTranslations("Admin");
    const format = await getFormatter();

    // Signed in, but no position or responsibility that opens the admin.
    if (!can(user, "admin.access")) {
        return (
            <EmptyState
                headingLevel="h1"
                icon={UserRound}
                title={tAdmin("noResponsibilityTitle")}
                body={tAdmin("noResponsibilityBody")}
                className="py-16"
            />
        );
    }

    const supabase = await createClient();
    const [members, groups] = await Promise.all([
        can(user, "members.view")
            ? count(
                  "members",
                  supabase
                      .from("people")
                      .select("id", { count: "exact", head: true })
                      .eq("activity", "active"),
              )
            : null,
        can(user, "groups.view")
            ? count(
                  "groups",
                  supabase
                      .from("groups")
                      .select("id", { count: "exact", head: true })
                      .is("archived_at", null),
              )
            : null,
    ]);

    const quick: (QuickAction & { show: boolean })[] = [
        {
            show: can(user, "members.manage"),
            href: "/admin/people/new",
            icon: UserPlus,
            label: t("quick.addPerson"),
            description: t("quick.addPersonNote"),
        },
        {
            show: can(user, "users.manage"),
            href: "/admin/users/invite",
            icon: UserRoundPlus,
            label: t("quick.invite"),
            description: t("quick.inviteNote"),
        },
        {
            show: true,
            href: "/admin/account",
            icon: UserRound,
            label: t("quick.account"),
            description: t("quick.accountNote"),
        },
    ];

    return (
        <div className="flex flex-col gap-8">
            <header className="border-gold flex flex-col gap-2 border-b pb-6">
                <h1 className="text-gold-text font-sans text-xs font-semibold tracking-wide uppercase">
                    {tAdmin("dashboardTitle")}
                </h1>
                <p className="font-heading text-heading text-3xl leading-tight font-semibold md:text-[2.5rem]">
                    {t(`greeting.${partOfDay(new Date())}`, {
                        name: user.profile.full_name,
                    })}
                </p>
                <p className="text-ink-muted text-base">{t("subtitle")}</p>
            </header>

            <section
                aria-label={tAdmin("dashboardTitle")}
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                {members !== null && (
                    <StatCard
                        icon={Contact}
                        label={t("stats.members")}
                        value={format.number(members)}
                        note={t("stats.membersNote")}
                        href="/admin/people"
                    />
                )}
                {groups !== null && (
                    <StatCard
                        icon={UsersRound}
                        label={t("stats.groups")}
                        value={format.number(groups)}
                        note={t("stats.groupsNote")}
                        href="/admin/cell-groups"
                    />
                )}
            </section>

            <div className="max-w-xl">
                <QuickActions
                    title={t("quick.title")}
                    actions={quick.filter((q) => q.show)}
                />
            </div>
        </div>
    );
}
