"use client";

import { useTranslations } from "next-intl";

/**
 * Shown inside the admin shell while the next page loads, so a menu click answers at once
 * (001 T033; plan section 9, S8.1). Placeholder blocks only: no data.
 */
export default function AdminLoading() {
    const t = useTranslations("Admin");
    return (
        <div role="status" aria-live="polite" className="flex flex-col gap-4">
            <span className="sr-only">{t("loading")}</span>
            <div
                aria-hidden="true"
                className="bg-muted h-8 w-48 animate-pulse rounded-md"
            />
            <div aria-hidden="true" className="flex flex-col gap-2">
                <div className="bg-muted h-4 w-full max-w-xl animate-pulse rounded-md" />
                <div className="bg-muted h-4 w-full max-w-md animate-pulse rounded-md" />
                <div className="bg-muted h-4 w-full max-w-lg animate-pulse rounded-md" />
            </div>
        </div>
    );
}
