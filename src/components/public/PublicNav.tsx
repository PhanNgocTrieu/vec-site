"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { isCurrent, PUBLIC_NAV } from "./nav-links";

/**
 * The main menu links. `layout="bar"` on wide screens (in the header), `"list"` in the
 * phone drawer. The current page has aria-current="page".
 */
export function PublicNav({
    layout,
    onNavigate,
}: {
    layout: "bar" | "list";
    onNavigate?: () => void;
}) {
    const t = useTranslations("PublicNav");
    const pathname = usePathname();

    return (
        <nav aria-label={t("label")}>
            <ul
                className={cn(
                    layout === "bar"
                        ? "flex items-center gap-1"
                        : "flex flex-col gap-1",
                )}
            >
                {PUBLIC_NAV.map(({ key, href }) => {
                    const current = isCurrent(href, pathname);
                    return (
                        <li key={key}>
                            <Link
                                href={href}
                                onClick={onNavigate}
                                aria-current={current ? "page" : undefined}
                                className={cn(
                                    "hover:bg-muted block rounded-md font-medium",
                                    layout === "bar"
                                        ? "px-3 py-2 text-sm"
                                        : "px-3 py-3 text-base",
                                    current
                                        ? "text-brand-navy decoration-brand-gold underline decoration-2 underline-offset-8"
                                        : "text-foreground",
                                )}
                            >
                                {t(key)}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
