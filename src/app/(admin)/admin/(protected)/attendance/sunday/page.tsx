import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    editState,
    isDay,
    sundayOnOrBefore,
    vietnamToday,
} from "@/lib/attendance/dates";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatDay } from "@/lib/finance/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { NewcomerForm, NewcomerVisitList } from "./NewcomerForm";
import { SundayCountForm } from "./SundayCountForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Attendance.sunday");
    return { title: t("title") };
}

/**
 * The Secretary's side of the Sunday service (005 US2, plan D7, D8): the head count, the
 * newcomers, and each cell group's roll at a glance (the leads mark their members on
 * Take attendance).
 */
export default async function SundayServicePage({
    searchParams,
}: PageProps<"/admin/attendance/sunday">) {
    const user = await requirePermission("attendance.record_sunday");
    const t = await getTranslations("Attendance.sunday");
    const locale = await getLocale();
    const params = await searchParams;
    const today = vietnamToday();
    const asked = typeof params.date === "string" ? params.date : undefined;
    const date = sundayOnOrBefore(isDay(asked) ? asked : today);

    const supabase = await createClient();
    const [settings, overview, visits] = await Promise.all([
        supabase.from("attendance_settings").select("start_date").single(),
        supabase.rpc("sunday_overview", { p_date: date }),
        supabase
            .from("newcomer_visits")
            .select(
                "newcomer_id, newcomers(full_name, phone, email), meetings!inner(meeting_date, kind)",
            )
            .eq("meetings.kind", "sunday")
            .eq("meetings.meeting_date", date),
    ]);
    if (settings.error) throw settings.error;
    if (overview.error) throw overview.error;
    if (visits.error) throw visits.error;

    const state = editState(date, today, settings.data.start_date);
    const editable = state === "open";
    const manageNewcomers = can(user, "newcomers.manage");
    const first = overview.data[0];
    const markedTotal = overview.data.reduce((n, g) => n + g.present, 0);
    const recorded = visits.data.flatMap((v) =>
        v.newcomers
            ? [
                  {
                      id: v.newcomer_id,
                      fullName: v.newcomers.full_name,
                      contact: v.newcomers.phone ?? v.newcomers.email ?? "",
                  },
              ]
            : [],
    );
    const groupName = (g: { name_en: string | null; name_vi: string | null }) =>
        (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ??
        "";

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />

            <form
                method="get"
                aria-label={t("pickerLabel")}
                className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-end gap-3 border p-4"
            >
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sunday-date">{t("date")}</Label>
                    <input
                        id="sunday-date"
                        type="date"
                        name="date"
                        defaultValue={date}
                        max={today}
                        className={cn(NATIVE_FIELD, "h-12")}
                    />
                </div>
                <Button type="submit" variant="outline" className="h-12 px-5">
                    {t("show")}
                </Button>
                <p className="text-muted-foreground w-full text-sm">
                    {formatDay(date, locale)}
                </p>
            </form>

            {!editable && (
                <p
                    role="note"
                    className="bg-info-bg text-info-fg rounded-md p-3 text-sm"
                >
                    {t(`readOnly.${state}`, {
                        date: formatDay(settings.data.start_date, locale),
                    })}
                </p>
            )}

            <section
                aria-labelledby="sunday-counts"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="sunday-counts"
                    className="text-heading text-xl font-semibold"
                >
                    {t("countsHeading")}
                </h2>
                <SundayCountForm
                    key={date}
                    date={date}
                    editable={editable}
                    version={first?.meeting_version ?? null}
                    headCount={first?.head_count ?? null}
                    anonymousNewcomers={first?.anonymous_newcomers ?? 0}
                    markedTotal={markedTotal}
                />
            </section>

            <section
                aria-labelledby="sunday-groups"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="sunday-groups"
                    className="text-heading text-xl font-semibold"
                >
                    {t("groupsHeading")}
                </h2>
                <p className="text-muted-foreground text-sm">
                    {t("groupsIntro")}
                </p>
                <ul className="divide-line flex flex-col divide-y">
                    {overview.data.map((g) => (
                        <li
                            key={g.group_id}
                            data-sunday-group={g.group_id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                            <span className="font-medium">{groupName(g)}</span>
                            <span className="flex items-center gap-3">
                                <StatusBadge
                                    tone={g.roll_taken ? "success" : "neutral"}
                                    label={
                                        g.roll_taken
                                            ? t("rollTaken")
                                            : t("rollNotTaken")
                                    }
                                />
                                <span className="tabular min-w-20 text-right text-sm">
                                    {t("present", { count: g.present })}
                                </span>
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-11 px-4"
                                >
                                    <Link
                                        href={`/admin/attendance?kind=sunday&group=${g.group_id}&date=${date}`}
                                        aria-label={t("openRollLabel", {
                                            name: groupName(g),
                                        })}
                                    >
                                        {t("openRoll")}
                                    </Link>
                                </Button>
                            </span>
                        </li>
                    ))}
                </ul>
                <p className="text-sm font-semibold">
                    {t("markedTotal", { count: markedTotal })}
                </p>
            </section>

            <section
                aria-labelledby="sunday-newcomers"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="sunday-newcomers"
                    className="text-heading text-xl font-semibold"
                >
                    {t("newcomersHeading")}
                </h2>
                <NewcomerVisitList
                    date={date}
                    editable={editable && manageNewcomers}
                    recorded={recorded}
                />
                {editable && manageNewcomers && <NewcomerForm date={date} />}
            </section>
        </div>
    );
}
