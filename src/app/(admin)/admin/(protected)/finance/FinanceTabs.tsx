"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { currentNavHref } from "@/components/admin/nav-items";
import { cn } from "@/lib/utils";

export type FinanceTab = "overview" | "ledger" | "reports" | "settings";

const HREFS: Record<FinanceTab, string> = {
    overview: "/admin/finance",
    ledger: "/admin/finance/ledger",
    reports: "/admin/finance/reports",
    settings: "/admin/finance/settings",
};

/**
 * The finance pages as tabs under one menu entry. The tab for the page you are on (or
 * under, like a ledger entry) is marked; the longest matching link wins so the overview
 * tab is not also marked on the ledger.
 */
export function FinanceTabs({ tabs }: { tabs: FinanceTab[] }) {
    const t = useTranslations("Finance.tabs");
    const items = tabs.map((tab) => ({ tab, href: HREFS[tab] }));
    const current = currentNavHref(usePathname(), items);
    return (
        <nav
            aria-label={t("label")}
            data-print="hide"
            className="border-line -mx-1 overflow-x-auto border-b px-1"
        >
            <ul className="flex min-w-max gap-1">
                {items.map(({ tab, href }) => {
                    const active = href === current;
                    return (
                        <li key={tab}>
                            <Link
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                    "focus-visible:ring-ring -mb-px block rounded-t-md border-b-2 px-4 py-2.5 text-sm font-medium outline-none focus-visible:ring-2",
                                    active
                                        ? "border-gold text-heading"
                                        : "text-ink-muted hover:text-heading border-transparent",
                                )}
                            >
                                {t(tab)}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
