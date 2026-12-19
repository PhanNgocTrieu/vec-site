import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { requireAnyPermission } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import { CalendarView } from "./CalendarView";
import {
    calendarMonth,
    daysOf,
    loadCalendar,
    monthKey,
    shiftMonth,
} from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Calendar");
    return { title: t("title") };
}

/**
 * Calendar (spec 3.1b, decisions 23 and 32): the church's plans and weekly meeting times of one
 * month, to see clashes at a glance. View only.
 */
export default async function CalendarPage({
    searchParams,
}: PageProps<"/admin/calendar">) {
    const user = await requireAnyPermission(["plans.view", "groups.view"]);
    const t = await getTranslations("Calendar");
    const locale = await getLocale();
    const today = todayInVietnam();
    const { year, month } = calendarMonth((await searchParams).month, today);
    const items = await loadCalendar(user, year, month, locale);

    const title = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
    const href = (y: number, m: number) =>
        `/admin/calendar?month=${monthKey(y, m)}`;
    const previous = shiftMonth(year, month, -1);
    const next = shiftMonth(year, month, 1);
    const isCurrent = monthKey(year, month) === today.slice(0, 7);

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            <nav
                aria-label={t("monthNav")}
                className="flex flex-wrap items-center gap-2"
            >
                <Button asChild variant="outline" size="icon">
                    <Link
                        href={href(previous.year, previous.month)}
                        aria-label={t("previous")}
                    >
                        <ChevronLeft aria-hidden />
                    </Link>
                </Button>
                <h2
                    aria-live="polite"
                    className="font-heading text-heading min-w-44 text-center text-xl font-semibold first-letter:uppercase"
                >
                    {title}
                </h2>
                <Button asChild variant="outline" size="icon">
                    <Link
                        href={href(next.year, next.month)}
                        aria-label={t("next")}
                    >
                        <ChevronRight aria-hidden />
                    </Link>
                </Button>
                {!isCurrent && (
                    <Button asChild variant="ghost" size="sm">
                        <Link href="/admin/calendar">{t("thisMonth")}</Link>
                    </Button>
                )}
            </nav>
            <CalendarView
                days={daysOf(year, month)}
                items={items}
                today={today}
            />
        </div>
    );
}
