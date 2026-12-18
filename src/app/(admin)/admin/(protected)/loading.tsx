"use client";

import { useTranslations } from "next-intl";
import { TopProgress } from "@/components/admin/NavigationProgress";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown inside the admin shell while the next page loads, so a menu click answers at once
 * (001 T033; plan section 9, S8.1). Placeholder blocks only (Skeleton, 010 T005): no data.
 */
export default function AdminLoading() {
    const t = useTranslations("Admin");
    return (
        <div role="status" aria-live="polite" className="flex flex-col gap-6">
            <TopProgress />
            <span className="sr-only">{t("loading")}</span>
            <Skeleton aria-hidden="true" className="h-9 w-64" />
            <div
                aria-hidden="true"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Skeleton className="rounded-card h-28" />
                <Skeleton className="rounded-card h-28" />
                <Skeleton className="rounded-card hidden h-28 sm:block" />
                <Skeleton className="rounded-card hidden h-28 xl:block" />
            </div>
            <Skeleton aria-hidden="true" className="rounded-card h-64" />
        </div>
    );
}
