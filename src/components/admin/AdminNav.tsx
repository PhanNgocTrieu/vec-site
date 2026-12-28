"use client";

import {
    Building2,
    CalendarHeart,
    CalendarRange,
    BookOpenText,
    ChartGantt,
    ChevronDown,
    Contact,
    FileText,
    Files,
    HandHeart,
    House,
    Info,
    LayoutDashboard,
    Library,
    Mail,
    MapPin,
    Newspaper,
    ListTree,
    PiggyBank,
    ReceiptText,
    ShieldUser,
    Tags,
    UserStar,
    Users,
    UsersRound,
    type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useId, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { SlideMark } from "./TabMotion";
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
    people: Contact,
    leaders: UserStar,
    finance: PiggyBank,
    departments: Building2,
    plans: ChartGantt,
    sermons: BookOpenText,
    cellGroups: UsersRound,
    posts: Newspaper,
    ministries: HandHeart,
    resources: Library,
    home: House,
    about: Info,
    visit: MapPin,
    contact: Mail,
    events: CalendarHeart,
    calendar: CalendarRange,
    documents: FileText,
    expenseRequests: ReceiptText,
    roles: ShieldUser,
    functionsDepartments: ListTree,
    documentTypes: Files,
    planCategories: Tags,
    users: Users,
};

/**
 * Menu links by section (spec-structure.md section 3). Each section after the first has a
 * heading that opens or folds it; the section of the current page opens by itself, the
 * others stay as the user left them on this device. The current page is marked for
 * screen readers and highlighted.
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
    // Unfolds smoothly only when someone opens it, not when a page loads.
    const [toggled, setToggled] = useState<string | null>(null);
    // One entry only, even when a page sits under several (functions pages).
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
        <nav
            data-slide-group
            aria-label={t("label")}
            className="flex flex-col gap-3"
        >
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
                                onClick={() => {
                                    setToggled(section);
                                    toggleSection(section);
                                }}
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
                                        "size-4 shrink-0 transition-transform duration-(--motion-base)",
                                        isOpen && "rotate-180",
                                    )}
                                />
                            </button>
                        )}
                        <ul
                            id={listId}
                            hidden={!isOpen}
                            aria-labelledby={folds ? headingId : undefined}
                            data-unfold={toggled === section || undefined}
                            className="flex flex-col gap-1"
                        >
                            {entries.map((item) => (
                                <NavLink
                                    key={item.key}
                                    item={item}
                                    current={item.href === currentHref}
                                    onNavigate={onNavigate}
                                />
                            ))}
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
                    "hover:bg-sidebar-accent focus-visible:ring-sidebar-ring relative isolate flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-[0.9375rem] font-medium transition-colors outline-none focus-visible:ring-2",
                    current &&
                        "text-sidebar-primary-foreground hover:bg-transparent",
                )}
            >
                {current && (
                    <SlideMark className="bg-sidebar-primary inset-0 -z-10 size-full rounded-md" />
                )}
                <PendingHighlight />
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

/** Colours the clicked menu entry at once, before its page has loaded. */
function PendingHighlight() {
    const { pending } = useLinkStatus();
    return (
        <span
            aria-hidden="true"
            className={cn(
                "bg-sidebar-primary/45 pointer-events-none absolute inset-0 -z-10 rounded-md opacity-0 transition-opacity",
                pending && "opacity-100",
            )}
        />
    );
}
