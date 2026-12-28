"use client";

import { useTranslations } from "next-intl";
import { TopProgress } from "@/components/admin/NavigationProgress";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown inside the admin shell while the next page loads, so a menu click answers at once
 * (001 T033; plan section 9, S8.1). Placeholder blocks only (Skeleton, 010 T005): no data.
 * The blocks wait a moment, so a page that is quick to load does not blink twice; the bar on
 * top and the menu answer the click meanwhile.
 */
export default function AdminLoading() {
    const t = useTranslations("Admin");
    return (
        <div role="status" aria-live="polite" className="flex flex-col gap-6">
            <TopProgress />
            <span className="sr-only">{t("loading")}</span>
            <div
                aria-hidden="true"
                className="animate-in fade-in-0 fill-mode-backwards flex flex-col gap-6 delay-(--motion-base) duration-(--motion-slow)"
            >
                <Skeleton className="h-9 w-64" />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Skeleton className="rounded-card h-28" />
                    <Skeleton className="rounded-card h-28" />
                    <Skeleton className="rounded-card hidden h-28 sm:block" />
                    <Skeleton className="rounded-card hidden h-28 xl:block" />
                </div>
                <Skeleton className="rounded-card h-64" />
            </div>
        </div>
    );
}
