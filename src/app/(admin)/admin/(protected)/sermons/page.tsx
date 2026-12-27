import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DataTableCard } from "@/components/admin/DataTableCard";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import {
    addMonths,
    currentMonth,
    isMonth,
    sundaysOf,
} from "@/lib/sermons/month";
import { createClient } from "@/lib/supabase/server";
import { SermonRows } from "./SermonRows";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("SermonSchedule");
    return { title: t("title") };
}

/**
 * Management → Schedule (spec 3.2, decision 74): every Sunday of a month, who is responsible
 * for what (preacher, interpreter, logistics, welcoming), then the title and scripture of the
 * sermon. sermons.view reads, sermons.manage types straight into the lists.
 */
export default async function SermonsPage({
    searchParams,
}: PageProps<"/admin/sermons">) {
    const user = await requirePermission("sermons.view");
    const canManage = can(user, "sermons.manage");
    const t = await getTranslations("SermonSchedule");
    const locale = await getLocale();
    const tag = locale === "vi" ? "vi-VN" : "en-GB";
    const asked = (await searchParams).month;
    const month =
        typeof asked === "string" && isMonth(asked) ? asked : currentMonth();
    const sundays = sundaysOf(month);

    const supabase = await createClient();
    const [schedule, leaders] = await Promise.all([
        supabase
            .from("sermon_schedule")
            .select(
                "sunday, title, scripture, preacher, interpreter, logistics, welcoming",
            )
            .in("sunday", sundays),
        canManage
            ? supabase
                  .from("leader_assignments")
                  .select("person_other, people(full_name)")
            : null,
    ]);
    if (schedule.error) throw schedule.error;
    if (leaders?.error) throw leaders.error;

    const format = (day: string, options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...options }).format(
            new Date(`${day}T00:00:00Z`),
        );
    const monthName = format(`${month}-01`, {
        month: "long",
        year: "numeric",
    });
    const rows = sundays.map((sunday) => {
        const found = schedule.data.find((s) => s.sunday === sunday);
        return {
            sunday,
            day: format(sunday, {
                weekday: "short",
                day: "numeric",
                month: "numeric",
            }),
            title: found?.title ?? "",
            scripture: found?.scripture ?? "",
            preacher: found?.preacher ?? "",
            interpreter: found?.interpreter ?? "",
            logistics: found?.logistics ?? "",
            welcoming: found?.welcoming ?? "",
        };
    });
    const names = [
        ...new Set(
            (leaders?.data ?? []).flatMap(
                (l) => l.people?.full_name ?? l.person_other ?? [],
            ),
        ),
    ].sort((a, b) => a.localeCompare(b, locale));

    const step = (by: number, label: string, Icon: typeof ChevronLeft) => (
        <Button asChild variant="outline" size="icon">
            <Link
                href={`/admin/sermons?month=${addMonths(month, by)}`}
                aria-label={label}
                title={label}
            >
                <Icon aria-hidden />
            </Link>
        </Button>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <nav
                        aria-label={t("months")}
                        className="flex items-center gap-2"
                    >
                        {step(-1, t("previous"), ChevronLeft)}
                        <Button asChild variant="outline">
                            <Link href="/admin/sermons">{t("thisMonth")}</Link>
                        </Button>
                        {step(1, t("next"), ChevronRight)}
                    </nav>
                }
            />
            {(["responsibility", "sermon"] as const).map((table) => (
                <DataTableCard
                    key={table}
                    headingId={`schedule-${table}`}
                    title={t("tableTitle", {
                        table: t(`tables.${table}`),
                        month:
                            monthName.charAt(0).toUpperCase() +
                            monthName.slice(1),
                    })}
                    // A new month starts with fresh rows.
                    cards={
                        <FreshForm>
                            <SermonRows
                                key={month}
                                table={table}
                                rows={rows}
                                names={names}
                                canManage={canManage}
                            />
                        </FreshForm>
                    }
                />
            ))}
        </div>
    );
}
