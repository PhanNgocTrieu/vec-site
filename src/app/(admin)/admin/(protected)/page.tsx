import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import {
    Building2,
    CalendarDays,
    Contact,
    UserPlus,
    UserRound,
    UsersRound,
    UserRoundPlus,
} from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import { FundChart } from "@/components/admin/FundChart";
import {
    QuickActions,
    type QuickAction,
} from "@/components/admin/QuickActions";
import { StatCard } from "@/components/admin/StatCard";
import { can, requireActiveUser } from "@/lib/auth/permissions";
import { EVENT_TIME_ZONE } from "@/lib/events/time";
import { formatPlanTime } from "@/lib/plans/format";
import { STATUS_TONE } from "@/lib/plans/progress";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatVnd } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import {
    loadFunds,
    loadPendingInvoices,
    loadStats,
    loadUpcomingPlans,
} from "./data";

/** Background of the greeting: a flat sample in public/images until a real photo replaces it. */
const DASHBOARD_PICTURE = "/images/dashboard-hero.svg";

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

/**
 * Dashboard (spec-structure.md 3.1), by what the viewer may see: figures, invoices
 * waiting for a decision, the next 7 days of events, fund balances and a 6-month chart of
 * income and expense by fund, then shortcuts. Each part is read through the same RLS as
 * its own page.
 */
export default async function AdminHome() {
    const user = await requireActiveUser();
    const t = await getTranslations("Dashboard");
    const tp = await getTranslations("Plans");
    const tAdmin = await getTranslations("Admin");
    const format = await getFormatter();
    const locale = await getLocale();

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
    const now = new Date();
    const [stats, invoices, week, funds] = await Promise.all([
        loadStats(supabase, user, now),
        loadPendingInvoices(supabase),
        loadUpcomingPlans(supabase, user, now),
        loadFunds(supabase, user, locale),
    ]);

    const money = (n: number) => formatVnd(n, locale);
    // Short enough to fit under a column on a phone: "Oct", or "T10" in Vietnamese.
    const monthLabel = (month: string) =>
        locale === "vi"
            ? `T${Number(month.slice(5, 7))}`
            : new Intl.DateTimeFormat("en-GB", {
                  month: "short",
                  timeZone: "UTC",
              }).format(new Date(`${month}T00:00:00Z`));
    const thisMonth = funds?.reduce(
        (sum, f) => {
            const m = f.months[f.months.length - 1];
            return {
                income: sum.income + m.income,
                expense: sum.expense + m.expense,
            };
        },
        { income: 0, expense: 0 },
    );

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

    const card =
        "border-line bg-surface shadow-card rounded-card flex min-w-0 flex-col gap-4 border p-5 md:p-6";
    const heading = "font-heading text-heading text-xl font-semibold";
    const more =
        "text-heading focus-visible:ring-ring rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2";

    return (
        <div className="flex flex-col gap-8">
            <header className="border-line bg-surface rounded-card relative overflow-hidden border">
                {/* Background picture behind the greeting, as in the owner's design; a sample
                    until the church has a photo of its own (owner, 2026-12-18). The surface
                    colour covers its left part so the text keeps its contrast. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={DASHBOARD_PICTURE}
                    alt=""
                    className="absolute inset-0 size-full object-cover object-right"
                />
                <div
                    aria-hidden
                    className="from-surface via-surface/95 md:via-surface/90 to-surface/80 absolute inset-0 bg-linear-to-r md:via-45% md:to-transparent md:to-70%"
                />
                <div className="relative flex flex-col gap-3 p-6 md:max-w-[60%] md:p-8 lg:py-10">
                    <h1 className="text-gold-text font-sans text-xs font-semibold tracking-wide uppercase">
                        {tAdmin("dashboardTitle")}
                    </h1>
                    <p className="font-heading text-heading text-3xl leading-tight font-semibold md:text-[2.5rem]">
                        {t(`greeting.${partOfDay(now)}`, {
                            name: user.profile.full_name,
                        })}
                    </p>
                    <p className="text-ink-muted text-base">{t("subtitle")}</p>
                    <p className="bg-surface-muted text-heading inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-sm font-medium">
                        <CalendarDays aria-hidden className="size-4" />
                        <time dateTime={now.toISOString()}>
                            {format.dateTime(now, {
                                dateStyle: "full",
                                timeZone: EVENT_TIME_ZONE,
                            })}
                        </time>
                    </p>
                </div>
            </header>

            <section
                aria-label={t("stats.label")}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                {stats.members !== null && (
                    <StatCard
                        icon={Contact}
                        label={t("stats.members")}
                        value={format.number(stats.members)}
                        note={t("stats.membersNote")}
                        href="/admin/people"
                    />
                )}
                {stats.departments !== null && (
                    <StatCard
                        icon={Building2}
                        label={t("stats.departments")}
                        value={format.number(stats.departments)}
                        href="/admin/departments"
                    />
                )}
                {stats.cellGroups !== null && (
                    <StatCard
                        icon={UsersRound}
                        label={t("stats.cellGroups")}
                        value={format.number(stats.cellGroups)}
                        href="/admin/cell-groups"
                    />
                )}
                {stats.upcomingEvents !== null && (
                    <StatCard
                        icon={CalendarDays}
                        label={t("stats.events")}
                        value={format.number(stats.upcomingEvents)}
                        note={t("stats.eventsNote")}
                        href="/admin/plans"
                    />
                )}
            </section>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {invoices && (
                    <section aria-labelledby="dash-invoices" className={card}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 id="dash-invoices" className={heading}>
                                {t("invoices.title")}
                            </h2>
                            <Link href="/admin/invoices" className={more}>
                                {t("invoices.all")}
                            </Link>
                        </div>
                        {invoices.total === 0 ? (
                            <p className="text-ink-muted text-sm">
                                {t("invoices.none")}
                            </p>
                        ) : (
                            <>
                                <p className="text-ink text-sm">
                                    {t("invoices.count", {
                                        count: invoices.total,
                                    })}
                                </p>
                                <ul className="flex flex-col gap-2">
                                    {invoices.latest.map((r) => (
                                        <li key={r.id}>
                                            <Link
                                                href={`/admin/invoices/${r.id}`}
                                                className="border-line hover:bg-surface-muted focus-visible:ring-ring flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md border px-4 py-3 outline-none focus-visible:ring-2"
                                            >
                                                <span className="min-w-0 font-medium break-words">
                                                    {r.purpose}
                                                </span>
                                                <span className="tabular text-ink-muted text-sm">
                                                    {money(r.amount)}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </section>
                )}

                {week && (
                    <section aria-labelledby="dash-week" className={card}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 id="dash-week" className={heading}>
                                {t("upcoming.title")}
                            </h2>
                            <Link href="/admin/plans?tab=list" className={more}>
                                {t("upcoming.all")}
                            </Link>
                        </div>
                        <p className="text-ink-muted text-sm">
                            {t("upcoming.hint")}
                        </p>
                        {week.length === 0 ? (
                            <p className="text-ink-muted text-sm">
                                {t("upcoming.none")}
                            </p>
                        ) : (
                            <ul
                                tabIndex={0}
                                aria-label={t("upcoming.title")}
                                data-upcoming-plans
                                className="focus-visible:ring-ring flex max-h-96 flex-col gap-2 overflow-y-auto rounded-md pr-1 outline-none focus-visible:ring-2"
                            >
                                {week.map((e) => (
                                    <li key={e.id}>
                                        <Link
                                            href={`/admin/plans/${e.id}`}
                                            className="border-line hover:bg-surface-muted focus-visible:ring-ring flex items-center gap-4 rounded-md border px-3 py-3 outline-none focus-visible:ring-2"
                                        >
                                            <span
                                                aria-hidden
                                                className="bg-surface-muted text-heading flex w-12 shrink-0 flex-col items-center rounded-md py-1.5 leading-none"
                                            >
                                                <span className="text-gold-text text-[0.6875rem] font-semibold uppercase">
                                                    {format.dateTime(
                                                        new Date(e.startsAt),
                                                        {
                                                            month: "short",
                                                            timeZone:
                                                                EVENT_TIME_ZONE,
                                                        },
                                                    )}
                                                </span>
                                                <span className="font-heading tabular text-xl font-semibold">
                                                    {format.dateTime(
                                                        new Date(e.startsAt),
                                                        {
                                                            day: "numeric",
                                                            timeZone:
                                                                EVENT_TIME_ZONE,
                                                        },
                                                    )}
                                                </span>
                                            </span>
                                            <span className="flex min-w-0 flex-1 flex-col gap-1">
                                                <span className="font-medium break-words">
                                                    {e.title}
                                                </span>
                                                <span className="text-ink-muted truncate text-sm">
                                                    <time dateTime={e.endsAt}>
                                                        {t("upcoming.until", {
                                                            date: formatPlanTime(
                                                                e.endsAt,
                                                                locale,
                                                            ),
                                                        })}
                                                    </time>
                                                    {e.pic && ` · ${e.pic}`}
                                                </span>
                                            </span>
                                            <StatusBadge
                                                tone={STATUS_TONE[e.status]}
                                                label={tp(`status.${e.status}`)}
                                            />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}
            </div>

            {funds && thisMonth && (
                <section aria-labelledby="dash-funds" className={card}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 id="dash-funds" className={heading}>
                            {t("funds.title")}
                        </h2>
                        <Link href="/admin/finance" className={more}>
                            {t("funds.all")}
                        </Link>
                    </div>
                    {funds.length === 0 ? (
                        <p className="text-ink-muted text-sm">
                            {t("funds.none")}
                        </p>
                    ) : (
                        <>
                            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                {funds.map((f) => (
                                    <div
                                        key={f.id}
                                        className="bg-surface-muted flex min-w-0 flex-col gap-1 rounded-md p-4"
                                    >
                                        <dt className="text-ink text-sm font-medium">
                                            {f.name}
                                        </dt>
                                        <dd className="font-heading text-heading tabular text-2xl font-semibold break-words">
                                            {money(f.balance)}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <dl className="text-ink flex flex-wrap gap-x-8 gap-y-2 text-sm">
                                <div className="flex gap-2">
                                    <dt className="text-ink-muted">
                                        {t("funds.incomeThisMonth")}
                                    </dt>
                                    <dd className="tabular font-semibold">
                                        {money(thisMonth.income)}
                                    </dd>
                                </div>
                                <div className="flex gap-2">
                                    <dt className="text-ink-muted">
                                        {t("funds.expenseThisMonth")}
                                    </dt>
                                    <dd className="tabular font-semibold">
                                        {money(thisMonth.expense)}
                                    </dd>
                                </div>
                            </dl>
                            <h3 className="text-ink mt-2 font-semibold">
                                {t("funds.chartTitle")}
                            </h3>
                            <FundChart
                                funds={funds}
                                monthLabel={monthLabel}
                                money={money}
                            />
                        </>
                    )}
                </section>
            )}

            <div className="max-w-xl">
                <QuickActions
                    title={t("quick.title")}
                    actions={quick.filter((q) => q.show)}
                />
            </div>
        </div>
    );
}
