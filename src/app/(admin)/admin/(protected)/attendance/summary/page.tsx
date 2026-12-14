import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, Church, Download, UserPlus, Users } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatCard } from "@/components/admin/StatCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { canSeeAttendance } from "@/lib/attendance/access";
import { vietnamToday } from "@/lib/attendance/dates";
import { countText, yearChoices } from "@/lib/attendance/summary";
import { FORBIDDEN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { MEETING_KINDS } from "@/lib/validation/attendance";
import { loadSummary, summaryParams } from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Attendance.summary");
    return { title: t("title") };
}

/**
 * Yearly totals (005 US5): for each person, how many times present and absent in a year,
 * for one kind of meeting. Each reader sees the groups in their scope (plan D6); a year
 * before the attendance start date shows "-".
 */
export default async function AttendanceSummaryPage({
    searchParams,
}: PageProps<"/admin/attendance/summary">) {
    const user = await requireActiveUser();
    if (!(await canSeeAttendance(user))) redirect(FORBIDDEN_PATH);
    const t = await getTranslations("Attendance.summary");
    const tk = await getTranslations("Attendance.kinds");
    const locale = await getLocale();
    const params = await searchParams;

    const supabase = await createClient();
    const { data: settings, error } = await supabase
        .from("attendance_settings")
        .select("start_date")
        .single();
    if (error) throw error;
    const today = vietnamToday();
    const thisYear = Number(today.slice(0, 4));
    const years = yearChoices(today, settings.start_date);
    const { year, kind } = summaryParams(
        params,
        years,
        thisYear,
        MEETING_KINDS,
    );
    const { rows, totals } = await loadSummary(year, kind, locale);
    const query = (k: string) => `?year=${year}&kind=${k}`;

    return (
        <div className="flex flex-col gap-5">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <Button asChild variant="outline">
                        <a
                            href={`/admin/attendance/summary/export${query(kind)}`}
                            download
                        >
                            <Download aria-hidden />
                            {t("export")}
                        </a>
                    </Button>
                }
            />

            <nav aria-label={t("kindLabel")} className="flex flex-wrap gap-2">
                {MEETING_KINDS.map((k) => (
                    <Link
                        key={k}
                        href={query(k)}
                        aria-current={k === kind ? "page" : undefined}
                        className={cn(
                            "border-line rounded-full border px-4 py-2.5 text-sm font-semibold",
                            k === kind
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-surface hover:bg-surface-muted",
                        )}
                    >
                        {tk(k)}
                    </Link>
                ))}
            </nav>

            <form
                method="get"
                aria-label={t("pickerLabel")}
                className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-end gap-3 border p-4"
            >
                <input type="hidden" name="kind" value={kind} />
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="summary-year">{t("year")}</Label>
                    <select
                        id="summary-year"
                        name="year"
                        defaultValue={year}
                        className={cn(NATIVE_FIELD, "h-12 min-w-32")}
                    >
                        {years.map((y) => (
                            <option key={y} value={y}>
                                {y}
                            </option>
                        ))}
                    </select>
                </div>
                <Button type="submit" variant="outline" className="h-12 px-5">
                    {t("show")}
                </Button>
            </form>

            {totals && (
                <section
                    aria-label={t("totalsLabel")}
                    className="grid gap-4 sm:grid-cols-3"
                >
                    <StatCard
                        icon={CalendarDays}
                        label={t("services")}
                        value={countText(totals.services)}
                    />
                    <StatCard
                        icon={Church}
                        label={t("headCount")}
                        value={countText(totals.headCount)}
                    />
                    <StatCard
                        icon={UserPlus}
                        label={t("newcomers")}
                        value={countText(totals.newcomers)}
                    />
                </section>
            )}

            <DataTableCard
                headingId="summary-list"
                title={t("listTitle", { kind: tk(kind), year })}
                count={rows.length}
                empty={
                    rows.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            headingLevel="h3"
                            title={t("empty")}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.name")}</TableHead>
                                <TableHead>{t("columns.groups")}</TableHead>
                                <TableHead className="text-right">
                                    {t("columns.present")}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t("columns.absent")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow
                                    key={r.personId}
                                    data-summary-person={r.personId}
                                >
                                    <TableCell className="font-medium">
                                        {r.name}
                                    </TableCell>
                                    <TableCell>{r.groups.join(", ")}</TableCell>
                                    <TableCell
                                        className="tabular text-right"
                                        data-present
                                    >
                                        {countText(r.present)}
                                    </TableCell>
                                    <TableCell
                                        className="tabular text-right"
                                        data-absent
                                    >
                                        {countText(r.absent)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {rows.map((r) => (
                            <RowCard
                                key={r.personId}
                                className="flex flex-col gap-1"
                            >
                                <p className="text-ink font-semibold">
                                    {r.name}
                                </p>
                                <p className="text-muted-foreground text-sm">
                                    {r.groups.join(", ")}
                                </p>
                                <p className="tabular text-sm">
                                    {t("card", {
                                        present: countText(r.present),
                                        absent: countText(r.absent),
                                    })}
                                </p>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
