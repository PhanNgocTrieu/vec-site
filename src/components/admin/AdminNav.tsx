"use client";

import {
    Contact,
    Flag,
    HeartHandshake,
    House,
    Network,
    LayoutDashboard,
    ScrollText,
    Tags,
    UserRound,
    UsersRound,
    Users,
    type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem, NavKey } from "./nav-items";

const ICONS: Record<NavKey, LucideIcon> = {
    dashboard: LayoutDashboard,
    myGroups: HeartHandshake,
    people: Contact,
    households: House,
    groups: UsersRound,
    orgChart: Network,
    users: Users,
    titles: Tags,
    milestoneTypes: Flag,
    auditLog: ScrollText,
    account: UserRound,
};

/** Menu links; the current page is marked for screen readers and highlighted. */
export function AdminNav({
    items,
    onNavigate,
}: {
    items: NavItem[];
    onNavigate?: () => void;
}) {
    const t = useTranslations("Admin.nav");
    const pathname = usePathname();

    return (
        <nav aria-label={t("label")}>
            <ul className="flex flex-col gap-1">
                {items.map(({ key, href }) => {
                    const Icon = ICONS[key];
                    const current =
                        href === "/admin"
                            ? pathname === href
                            : pathname === href ||
                              pathname.startsWith(`${href}/`);
                    return (
                        <li key={key}>
                            <Link
                                href={href}
                                onClick={onNavigate}
                                aria-current={current ? "page" : undefined}
                                className={cn(
                                    "hover:bg-sidebar-accent focus-visible:ring-sidebar-ring flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2",
                                    current &&
                                        "bg-sidebar-accent text-sidebar-primary",
                                )}
                            >
                                <Icon className="size-4" aria-hidden />
                                {t(key)}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
