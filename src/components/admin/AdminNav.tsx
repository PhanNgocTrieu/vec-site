"use client";

import {
    CalendarCog,
    CalendarDays,
    Church,
    ClipboardList,
    ListChecks,
    UserPlus,
    BookOpenText,
    Building2,
    CalendarCheck,
    ChartColumn,
    ClipboardCheck,
    Coins,
    Contact,
    Flag,
    HeartHandshake,
    LayoutDashboard,
    Milestone,
    Network,
    Palette,
    PiggyBank,
    ReceiptText,
    ScrollText,
    Settings2,
    Tags,
    UserRound,
    Users,
    UsersRound,
    type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { cn } from "@/lib/utils";
import {
    currentNavHref,
    navSections,
    type NavItem,
    type NavKey,
} from "./nav-items";

const ICONS: Record<NavKey, LucideIcon> = {
    dashboard: LayoutDashboard,
    orgChart: Network,
    memberChanges: ClipboardCheck,
    people: Contact,
    cellGroups: UsersRound,
    departments: Building2,
    attendance: ClipboardList,
    sundayService: Church,
    attendanceSummary: ListChecks,
    events: CalendarDays,
    newcomers: UserPlus,
    financeOverview: PiggyBank,
    offeringCounts: Coins,
    ledger: BookOpenText,
    expenseRequests: ReceiptText,
    financeReports: ChartColumn,
    accountingPeriods: CalendarCheck,
    financeSettings: Settings2,
    account: UserRound,
    myMilestones: Milestone,
    myCellGroups: HeartHandshake,
    myDepartments: Building2,
    titles: Tags,
    users: Users,
    milestoneTypes: Flag,
    attendanceSettings: CalendarCog,
    auditLog: ScrollText,
    styleGuide: Palette,
};

/**
 * Menu links by section (004 US13, plan D27): each section after the first has a
 * heading; Serving groups the two group lists. The current page is marked for screen
 * readers and highlighted.
 */
export function AdminNav({
    items,
    onNavigate,
}: {
    items: NavItem[];
    onNavigate?: () => void;
}) {
    const t = useTranslations("Admin.nav");
    const id = useId();
    // One entry only, even when a page sits under several (finance pages).
    const currentHref = currentNavHref(usePathname(), items);

    return (
        <nav aria-label={t("label")} className="flex flex-col gap-5">
            {navSections(items).map(({ section, items: entries }) => {
                const headingId = `${id}-${section}`;
                const serving = entries.filter((e) => e.group === "serving");
                return (
                    <div key={section} className="flex flex-col gap-1">
                        {section !== "top" && (
                            <p
                                id={headingId}
                                className="text-sidebar-muted px-3 text-xs font-semibold tracking-wide uppercase"
                            >
                                {t(`sections.${section}`)}
                            </p>
                        )}
                        <ul
                            aria-labelledby={
                                section !== "top" ? headingId : undefined
                            }
                            className="flex flex-col gap-1"
                        >
                            {entries.map((item) => {
                                if (item.group !== "serving")
                                    return (
                                        <NavLink
                                            key={item.key}
                                            item={item}
                                            current={item.href === currentHref}
                                            onNavigate={onNavigate}
                                        />
                                    );
                                // The Serving label comes once, before its entries.
                                if (item !== serving[0]) return null;
                                return (
                                    <li key="serving">
                                        <p
                                            id={`${id}-serving`}
                                            className="px-3 pt-1 pb-0.5 text-sm font-medium"
                                        >
                                            {t("serving")}
                                        </p>
                                        <ul
                                            aria-labelledby={`${id}-serving`}
                                            className="flex flex-col gap-1 pl-4"
                                        >
                                            {serving.map((s) => (
                                                <NavLink
                                                    key={s.key}
                                                    item={s}
                                                    current={
                                                        s.href === currentHref
                                                    }
                                                    onNavigate={onNavigate}
                                                />
                                            ))}
                                        </ul>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                );
            })}
        </nav>
    );
}

function NavLink({
    item: { key, href, count },
    current,
    onNavigate,
}: {
    item: NavItem;
    current: boolean;
    onNavigate?: () => void;
}) {
    const t = useTranslations("Admin.nav");
    const Icon = ICONS[key];
    return (
        <li>
            <Link
                href={href}
                onClick={onNavigate}
                aria-current={current ? "page" : undefined}
                className={cn(
                    "hover:bg-sidebar-accent focus-visible:ring-sidebar-ring flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-[0.9375rem] font-medium transition-colors outline-none focus-visible:ring-2",
                    current &&
                        "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary",
                )}
            >
                <Icon className="size-5 shrink-0" aria-hidden />
                {t(key)}
                {count ? (
                    <span className="bg-gold-soft text-navy ml-auto rounded-full px-2 text-xs font-semibold">
                        <span aria-hidden>{count}</span>
                        <span className="sr-only">
                            {t("waiting", { count })}
                        </span>
                    </span>
                ) : null}
            </Link>
        </li>
    );
}
