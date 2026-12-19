import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, ListChecks, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProgressBar } from "@/components/admin/ProgressBar";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatEventTime } from "@/lib/events/time";
import { planProgress, taskProgress } from "@/lib/plans/progress";
import { createClient } from "@/lib/supabase/server";
import { picChoices, planTitle } from "./data";
import { TimingChart } from "./TimingChart";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("title") };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The year of ?year=, or this year (Vietnam time). */
function chartYear(value: string | undefined): number {
    const year = Number(value);
    if (Number.isInteger(year) && year >= 2000 && year <= 2100) return year;
    return Number(
        new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Ho_Chi_Minh",
            year: "numeric",
        }).format(new Date()),
    );
}

/**
 * Plans (spec 3.2, decisions 28-31, plans.view): the timing chart of a year, then the list
 * of plans with how far their tasks are. plans.manage adds plans.
 */
export default async function PlansPage({
    searchParams,
}: PageProps<"/admin/plans">) {
    const user = await requirePermission("plans.view");
    const canManage = can(user, "plans.manage");
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const year = chartYear(one((await searchParams).year));

    const supabase = await createClient();
    const [plans, tasks, subs] = await Promise.all([
        supabase
            .from("plans")
            .select("id, title_en, title_vi, location, starts_at, ends_at")
            .order("starts_at"),
        supabase
            .from("plan_tasks")
            .select("id, plan_id, title, pic_id, status")
            .order("sort_order")
            .order("created_at"),
        supabase.from("plan_subtasks").select("task_id, done"),
    ]);
    if (plans.error) throw plans.error;
    if (tasks.error) throw tasks.error;
    if (subs.error) throw subs.error;

    const pics = new Map(
        (await picChoices(supabase)).map((c) => [c.value, c.label]),
    );

    const rows = plans.data.map((p) => {
        const own = tasks.data
            .filter((x) => x.plan_id === p.id)
            .map((x) => ({
                id: x.id,
                title: x.title,
                pic: x.pic_id ? (pics.get(x.pic_id) ?? null) : null,
                progress: taskProgress(
                    x.status,
                    subs.data
                        .filter((s) => s.task_id === x.id)
                        .map((s) => s.done),
                ),
            }));
        const progress = planProgress(own.map((x) => x.progress));
        return {
            id: p.id,
            title: planTitle(p, locale),
            location: p.location,
            startsAt: p.starts_at,
            endsAt: p.ends_at,
            tasks: own.length,
            taskRows: own,
            progress,
        };
    });
    // Plans that touch the chosen year (Vietnam time, UTC+7).
    const yearStart = Date.UTC(year, 0, 1) - 7 * 3_600_000;
    const yearEnd = Date.UTC(year + 1, 0, 1) - 7 * 3_600_000;
    const inYear = rows.filter(
        (r) =>
            Date.parse(r.endsAt) >= yearStart &&
            Date.parse(r.startsAt) < yearEnd,
    );

    const nav = (to: number, label: string, icon: React.ReactNode) => (
        <Button asChild variant="outline" size="sm">
            <Link href={`/admin/plans?year=${to}`} aria-label={label}>
                {icon}
            </Link>
        </Button>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canManage && (
                        <Button asChild>
                            <Link href="/admin/plans/new">
                                <Plus aria-hidden />
                                {t("addButton")}
                            </Link>
                        </Button>
                    )
                }
            />
            <Suspense>
                <DoneToast messages={{ deleted: t("done.deleted") }} />
            </Suspense>
            <nav
                aria-label={t("chart.yearNav")}
                className="flex items-center gap-2"
            >
                {nav(
                    year - 1,
                    t("chart.previous"),
                    <ChevronLeft aria-hidden />,
                )}
                <span className="text-heading tabular min-w-16 text-center font-semibold">
                    {year}
                </span>
                {nav(year + 1, t("chart.next"), <ChevronRight aria-hidden />)}
            </nav>
            <TimingChart
                year={year}
                locale={locale}
                plans={inYear.map((r) => ({ ...r, tasks: r.taskRows }))}
                now={new Date()}
            />
            <DataTableCard
                headingId="plans-list"
                title={t("listTitle")}
                count={rows.length}
                empty={
                    rows.length === 0 ? (
                        <EmptyState
                            icon={ListChecks}
                            headingLevel="h3"
                            title={t("empty.title")}
                            body={canManage ? t("empty.body") : undefined}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.title")}</TableHead>
                                <TableHead>{t("columns.when")}</TableHead>
                                <TableHead>{t("columns.tasks")}</TableHead>
                                <TableHead className="w-48">
                                    {t("columns.progress")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow key={r.id} data-plan={r.id}>
                                    <TableCell className="font-medium">
                                        <Link
                                            href={`/admin/plans/${r.id}`}
                                            className="underline underline-offset-4"
                                        >
                                            {r.title}
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        {formatEventTime(r.startsAt, locale)} →{" "}
                                        {formatEventTime(r.endsAt, locale)}
                                    </TableCell>
                                    <TableCell className="tabular">
                                        {r.tasks}
                                    </TableCell>
                                    <TableCell>
                                        {r.progress === null ? (
                                            <span className="text-ink-muted">
                                                —
                                            </span>
                                        ) : (
                                            <ProgressBar
                                                value={r.progress}
                                                label={t("overallLabel", {
                                                    title: r.title,
                                                })}
                                            />
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {rows.map((r) => (
                            <RowCard key={r.id}>
                                <div
                                    data-plan={r.id}
                                    className="flex flex-col gap-1"
                                >
                                    <Link
                                        href={`/admin/plans/${r.id}`}
                                        className="font-semibold underline underline-offset-4"
                                    >
                                        {r.title}
                                    </Link>
                                    <p className="text-sm">
                                        {formatEventTime(r.startsAt, locale)} →{" "}
                                        {formatEventTime(r.endsAt, locale)}
                                    </p>
                                    <p className="text-ink-muted text-sm">
                                        {t("tasksCount", { count: r.tasks })}
                                    </p>
                                    {r.progress !== null && (
                                        <ProgressBar
                                            value={r.progress}
                                            label={t("overallLabel", {
                                                title: r.title,
                                            })}
                                        />
                                    )}
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
