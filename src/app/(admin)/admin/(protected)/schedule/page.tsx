import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DataTableCard } from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import {
    addMonths,
    currentMonth,
    isMonth,
    sundaysOf,
} from "@/lib/sermons/month";
import { NAMES_LIST } from "@/lib/sermons/names-list";
import { createClient } from "@/lib/supabase/server";
import { groupName } from "../plans/pic";
import { AnnouncementBoard } from "./AnnouncementBoard";
import { LogisticsMonths } from "./LogisticsMonths";
import { SermonRows } from "./SermonRows";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("SermonSchedule");
    return { title: t("title") };
}

/**
 * Management → Schedule (spec 3.2, decision 74): every Sunday of a month, who is responsible
 * for what (opening prayer, worship leader, preacher, interpreter, welcoming).
 * sermons.view reads, sermons.manage types straight into the list. Below it, the
 * cell group in charge of logistics each month of the year, then the announcement cards of these
 * Sundays (decision 80).
 */
export default async function SchedulePage({
    searchParams,
}: PageProps<"/admin/schedule">) {
    const user = await requirePermission("sermons.view");
    const canManage = can(user, "sermons.manage");
    const t = await getTranslations("SermonSchedule");
    const locale = await getLocale();
    const tag = locale === "vi" ? "vi-VN" : "en-GB";
    const asked = (await searchParams).month;
    const month =
        typeof asked === "string" && isMonth(asked) ? asked : currentMonth();
    const sundays = sundaysOf(month);
    const year = Number(month.slice(0, 4));
    const yearMonths = Array.from(
        { length: 12 },
        (_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`,
    );

    const supabase = await createClient();
    const [schedule, leaders, logistics, groups, announcements] =
        await Promise.all([
            supabase
                .from("sermon_schedule")
                .select(
                    "sunday, opening_prayer, worship_leader, preacher, interpreter, welcoming",
                )
                .in("sunday", sundays),
            canManage
                ? supabase
                      .from("leader_assignments")
                      .select("person_other, people(full_name)")
                : null,
            supabase
                .from("schedule_logistics")
                .select("month, group_id, person")
                .in("month", yearMonths),
            supabase
                .from("groups")
                .select("id, name_en, name_vi, archived_at")
                .eq("kind", "small_group"),
            supabase
                .from("schedule_announcements")
                .select(
                    "id, sunday, title, time_text, location, content, file_path",
                )
                .in("sunday", sundays)
                .order("created_at"),
        ]);
    if (schedule.error) throw schedule.error;
    if (leaders?.error) throw leaders.error;
    if (logistics.error) throw logistics.error;
    if (groups.error) throw groups.error;
    if (announcements.error) throw announcements.error;

    const format = (day: string, options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...options }).format(
            new Date(`${day}T00:00:00Z`),
        );
    const capital = (text: string) =>
        text.charAt(0).toUpperCase() + text.slice(1);
    const dayName = (sunday: string) =>
        format(sunday, { weekday: "short", day: "numeric", month: "numeric" });
    const monthName = format(`${month}-01`, {
        month: "long",
        year: "numeric",
    });
    const rows = sundays.map((sunday) => {
        const found = schedule.data.find((s) => s.sunday === sunday);
        return {
            sunday,
            day: dayName(sunday),
            opening_prayer: found?.opening_prayer ?? "",
            worship_leader: found?.worship_leader ?? "",
            preacher: found?.preacher ?? "",
            interpreter: found?.interpreter ?? "",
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

    // An archived group is offered only where it is already chosen.
    const cellGroups = groups.data
        .map((g) => ({
            id: g.id,
            name: groupName(g, locale),
            archived: g.archived_at !== null,
        }))
        .filter(
            (g) =>
                !g.archived || logistics.data.some((l) => l.group_id === g.id),
        )
        .sort((a, b) => a.name.localeCompare(b.name, locale));

    const [nextSunday] = sundaysOf(addMonths(month, 1));

    const step = (to: string, label: string, Icon: typeof ChevronLeft) => (
        <Button asChild variant="outline" size="icon">
            <Link
                href={`/admin/schedule?month=${to}`}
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
                        {step(addMonths(month, -1), t("previous"), ChevronLeft)}
                        <Button asChild variant="outline">
                            <Link href="/admin/schedule">{t("thisMonth")}</Link>
                        </Button>
                        {step(addMonths(month, 1), t("next"), ChevronRight)}
                    </nav>
                }
            />
            <DataTableCard
                headingId="schedule-month"
                title={t("tableTitle", { month: capital(monthName) })}
                // A new month starts with fresh rows.
                cards={
                    <FreshForm>
                        <SermonRows
                            key={month}
                            rows={rows}
                            canManage={canManage}
                        />
                    </FreshForm>
                }
            />
            <DataTableCard
                headingId="schedule-logistics"
                title={t("logistics.title", { year: String(year) })}
                actions={
                    <nav
                        aria-label={t("logistics.years")}
                        className="flex items-center gap-2"
                    >
                        {step(
                            addMonths(month, -12),
                            t("logistics.previous"),
                            ChevronLeft,
                        )}
                        {step(
                            addMonths(month, 12),
                            t("logistics.next"),
                            ChevronRight,
                        )}
                    </nav>
                }
                cards={
                    <FreshForm>
                        <LogisticsMonths
                            key={year}
                            months={yearMonths.map((first) => {
                                const found = logistics.data.find(
                                    (l) => l.month === first,
                                );
                                return {
                                    month: first,
                                    name: capital(
                                        format(first, { month: "long" }),
                                    ),
                                    groupId: found?.group_id ?? "",
                                    typed: found?.person ?? "",
                                };
                            })}
                            groups={cellGroups}
                            canManage={canManage}
                        />
                    </FreshForm>
                }
            />
            <DataTableCard
                headingId="schedule-announcements"
                title={t("announcements.title", {
                    month: capital(monthName),
                })}
                cards={
                    <AnnouncementBoard
                        key={month}
                        month={month}
                        days={rows.map(({ sunday, day }) => ({ sunday, day }))}
                        nextDay={{
                            sunday: nextSunday,
                            day: dayName(nextSunday),
                        }}
                        cards={announcements.data.map((a) => ({
                            id: a.id,
                            sunday: a.sunday,
                            title: a.title,
                            time: a.time_text ?? "",
                            location: a.location ?? "",
                            content: a.content ?? "",
                            path: a.file_path,
                        }))}
                        canManage={canManage}
                    />
                }
            />
            {canManage && (
                <datalist id={NAMES_LIST}>
                    {names.map((name) => (
                        <option key={name} value={name} />
                    ))}
                </datalist>
            )}
            <Suspense>
                <DoneToast
                    messages={{
                        announcementSaved: t("announcements.done.saved"),
                        announcementCopied: t("announcements.done.copied"),
                        announcementMoved: t("announcements.done.moved"),
                        announcementDeleted: t("announcements.done.deleted"),
                    }}
                />
            </Suspense>
        </div>
    );
}
