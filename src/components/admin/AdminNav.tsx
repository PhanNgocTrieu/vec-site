"use client";

import {
    ClipboardPen,
    CalendarCog,
    CalendarDays,
    ChevronDown,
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
import { useId, useLayoutEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import {
    currentNavHref,
    navSections,
    sectionOf,
    type NavItem,
    type NavKey,
} from "./nav-items";
import {
    openSection,
    parseOpenSections,
    readOpenSections,
    subscribeOpenSections,
    toggleSection,
} from "./nav-state";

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
    plans: ClipboardPen,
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
 * Menu links by section (004 US13, plan D27; 010 US7, plan D16). Each section after the
 * first has a heading that opens or folds it; the section of the current page opens by
 * itself, the others stay as the user left them on this device. Serving and Attendance
 * & events are labelled groups inside Church. The current page is marked for screen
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
    const pathname = usePathname();
    // One entry only, even when a page sits under several (finance pages).
    const currentHref = currentNavHref(pathname, items);
    const currentSection = sectionOf(pathname, items);
    const stored = useSyncExternalStore(
        subscribeOpenSections,
        readOpenSections,
        () => null,
    );
    // Nothing stored yet (and on the server): only the current page's section is open.
    const open =
        stored === null
            ? new Set(currentSection ? [currentSection] : [])
            : parseOpenSections(stored);
    // Before paint, so the section of a page reached from elsewhere does not flash shut.
    useLayoutEffect(() => {
        if (currentSection && currentSection !== "top")
            openSection(currentSection);
    }, [currentSection]);

    return (
        <nav aria-label={t("label")} className="flex flex-col gap-3">
            {navSections(items).map(({ section, items: entries }) => {
                const headingId = `${id}-${section}`;
                const listId = `${id}-${section}-list`;
                const folds = section !== "top";
                const isOpen = !folds || open.has(section);
                // Waiting work stays visible on a folded heading.
                const waiting = entries.reduce((n, e) => n + (e.count ?? 0), 0);
                return (
                    <div key={section} className="flex flex-col gap-1">
                        {folds && (
                            <button
                                id={headingId}
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={listId}
                                onClick={() => toggleSection(section)}
                                className="text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-ring flex min-h-11 items-center gap-2 rounded-md px-3 text-left text-xs font-semibold tracking-wide uppercase transition-colors outline-none focus-visible:ring-2"
                            >
                                <span className="flex-1">
                                    {t(`sections.${section}`)}
                                </span>
                                {!isOpen && waiting > 0 && (
                                    <WaitingBadge count={waiting} />
                                )}
                                <ChevronDown
                                    aria-hidden
                                    className={cn(
                                        "size-4 shrink-0 transition-transform duration-(--motion-fast)",
                                        isOpen && "rotate-180",
                                    )}
                                />
                            </button>
                        )}
                        <ul
                            id={listId}
                            hidden={!isOpen}
                            aria-labelledby={folds ? headingId : undefined}
                            className="flex flex-col gap-1"
                        >
                            {entries.map((item) => {
                                if (!item.group)
                                    return (
                                        <NavLink
                                            key={item.key}
                                            item={item}
                                            current={item.href === currentHref}
                                            onNavigate={onNavigate}
                                        />
                                    );
                                // A group's label comes once, before its entries.
                                const members = entries.filter(
                                    (e) => e.group === item.group,
                                );
                                if (item !== members[0]) return null;
                                const groupId = `${id}-${item.group}`;
                                return (
                                    <li key={item.group}>
                                        <p
                                            id={groupId}
                                            className="px-3 pt-1 pb-0.5 text-sm font-medium"
                                        >
                                            {t(`groups.${item.group}`)}
                                        </p>
                                        <ul
                                            aria-labelledby={groupId}
                                            className="flex flex-col gap-1 pl-4"
                                        >
                                            {members.map((m) => (
                                                <NavLink
                                                    key={m.key}
                                                    item={m}
                                                    current={
                                                        m.href === currentHref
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

function WaitingBadge({ count }: { count: number }) {
    const t = useTranslations("Admin.nav");
    return (
        <span className="bg-gold-soft text-navy rounded-full px-2 text-xs font-semibold tracking-normal normal-case">
            <span aria-hidden>{count}</span>
            <span className="sr-only">{t("waiting", { count })}</span>
        </span>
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
                    <span className="ml-auto">
                        <WaitingBadge count={count} />
                    </span>
                ) : null}
            </Link>
        </li>
    );
}
