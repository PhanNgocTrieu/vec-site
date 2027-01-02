import type { Metadata } from "next";
import Link from "next/link";
import { SlideMark } from "@/components/admin/TabMotion";
import { TabPanel } from "@/components/admin/TabPanel";
import { Suspense } from "react";
import {
    ChevronLeft,
    ChevronRight,
    ListChecks,
    Pencil,
    Plus,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatPlanDate, formatPlanTime } from "@/lib/plans/format";
import {
    STATUS_TONE,
    TASK_STATUSES,
    type TaskStatus,
} from "@/lib/plans/progress";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { deletePlan } from "./actions";
import { picChoices, planCategories } from "./data";
import { picName as taskPic } from "./pic";
import { PlanStatus } from "./PlanStatus";
import { TimingChart, type ChartPlan } from "./TimingChart";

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

const SORTS = ["deadline", "start", "name"] as const;
type Sort = (typeof SORTS)[number];

/**
 * Plans (spec 3.2, decisions 28-38, plans.view): two tabs. Overview is the timing chart of a
 * year; List is the table of plans with a filter by category and status and a sort.
 * plans.manage adds, edits and deletes plans and
 * sets their status in the list; one that is done is locked (decision 84).
 */
export default async function PlansPage({
    searchParams,
}: PageProps<"/admin/plans">) {
    const user = await requirePermission("plans.view");
    const canManage = can(user, "plans.manage");
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const query = await searchParams;
    const tab = one(query.tab) === "list" ? "list" : "overview";
    const year = chartYear(one(query.year));
    const categoryFilter = one(query.category) ?? "";
    const statusFilter = TASK_STATUSES.find((s) => s === one(query.status));
    const sort: Sort = SORTS.find((s) => s === one(query.sort)) ?? "deadline";

    const supabase = await createClient();
    const [plans, tasks, categories, pics] = await Promise.all([
        supabase
            .from("plans")
            .select(
                "id, title, address, object, category_id, pic_id, starts_at, ends_at, status",
            )
            .order("ends_at")
            .order("starts_at"),
        supabase
            .from("plan_tasks")
            .select(
                "id, plan_id, title, deadline, status, pic_group_id, pic_person_id, pic_other, groups(name_en, name_vi), people(full_name)",
            )
            .order("sort_order")
            .order("created_at"),
        planCategories(supabase, locale),
        picChoices(supabase),
    ]);
    if (plans.error) throw plans.error;
    if (tasks.error) throw tasks.error;
    const categoryName = new Map(categories.map((c) => [c.value, c.label]));
    const picName = new Map(pics.map((p) => [p.value, p.label]));

    const rows = plans.data.map((p) => {
        const own = tasks.data
            .filter((x) => x.plan_id === p.id)
            .map((x) => ({
                id: x.id,
                title: x.title ?? "",
                deadline: x.deadline,
                pic: taskPic(x, locale),
                status: x.status as TaskStatus,
            }));
        return {
            id: p.id,
            title: p.title,
            startsAt: p.starts_at,
            endsAt: p.ends_at,
            address: p.address,
            object: p.object,
            categoryId: p.category_id,
            category: p.category_id
                ? (categoryName.get(p.category_id) ?? null)
                : null,
            pic: p.pic_id ? (picName.get(p.pic_id) ?? null) : null,
            tasks: own,
            status: p.status as TaskStatus,
        };
    });

    const header = (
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
    );
    const tabs = (
        <nav
            aria-label={t("tabs.label")}
            data-slide-group
            className="border-line border-b"
        >
            <ul className="flex gap-1">
                {(["overview", "list"] as const).map((id) => (
                    <li key={id}>
                        <Link
                            href={
                                id === "overview"
                                    ? "/admin/plans"
                                    : "/admin/plans?tab=list"
                            }
                            aria-current={id === tab ? "page" : undefined}
                            className={cn(
                                "focus-visible:ring-ring relative -mb-px block rounded-t-md border-b-2 border-transparent px-4 py-2.5 text-sm font-medium transition-colors duration-(--motion-base) outline-none focus-visible:ring-2",
                                id === tab
                                    ? "text-heading"
                                    : "text-ink-muted hover:text-heading",
                            )}
                        >
                            {t(`tabs.${id}`)}
                            {id === tab && (
                                <SlideMark className="bg-gold -bottom-0.5 left-0 h-0.5 w-full" />
                            )}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
    const toast = (
        <Suspense>
            <DoneToast messages={{ deleted: t("done.deleted") }} />
        </Suspense>
    );

    if (tab === "overview") {
        // Plans that touch the chosen year (Vietnam time, UTC+7).
        const yearStart = Date.UTC(year, 0, 1) - 7 * 3_600_000;
        const yearEnd = Date.UTC(year + 1, 0, 1) - 7 * 3_600_000;
        const inYear: ChartPlan[] = rows.filter(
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
                {header}
                {toast}
                {tabs}
                <TabPanel key="overview">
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
                        {nav(
                            year + 1,
                            t("chart.next"),
                            <ChevronRight aria-hidden />,
                        )}
                    </nav>
                    <TimingChart
                        year={year}
                        locale={locale}
                        plans={inYear}
                        now={new Date()}
                    />
                </TabPanel>
            </div>
        );
    }

    // List tab: filter, then sort.
    const shown = rows
        .filter(
            (r) =>
                (!categoryFilter || r.categoryId === categoryFilter) &&
                (!statusFilter || r.status === statusFilter),
        )
        .sort((a, b) =>
            sort === "name"
                ? a.title.localeCompare(b.title, locale)
                : sort === "start"
                  ? a.startsAt.localeCompare(b.startsAt)
                  : a.endsAt.localeCompare(b.endsAt),
        );
    const filtered = Boolean(categoryFilter || statusFilter);
    const status = (r: (typeof rows)[number]) =>
        canManage ? (
            <PlanStatus id={r.id} title={r.title} status={r.status} />
        ) : (
            <StatusBadge
                tone={STATUS_TONE[r.status]}
                label={t(`status.${r.status}`)}
            />
        );
    const actions = (r: (typeof rows)[number]) =>
        canManage && (
            <div className="flex items-center justify-end gap-1">
                {/* A program that is done is locked. */}
                {r.status !== "done" && (
                    <Button asChild variant="ghost" size="sm">
                        <Link
                            href={`/admin/plans/${r.id}/edit`}
                            aria-label={t("editLabel", { title: r.title })}
                        >
                            <Pencil aria-hidden />
                            {t("edit")}
                        </Link>
                    </Button>
                )}
                <ConfirmDelete
                    action={deletePlan.bind(null, r.id)}
                    doneHref="/admin/plans?tab=list&done=deleted"
                    buttonLabel={t("delete")}
                    label={t("deleteLabel", { title: r.title })}
                    title={t("deleteTitle", { title: r.title })}
                    text={t("deleteConfirm")}
                    confirm={t("delete")}
                    cancel={t("cancel")}
                    errors={{
                        forbidden: t("errors.forbidden"),
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                />
            </div>
        );

    return (
        <div className="flex flex-col gap-6">
            {header}
            {toast}
            {tabs}
            <TabPanel key="list">
                <form
                    method="get"
                    action="/admin/plans"
                    aria-label={t("filter.label")}
                    className="flex flex-wrap items-end gap-3"
                >
                    <input type="hidden" name="tab" value="list" />
                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="f-category"
                            className="text-sm font-medium"
                        >
                            {t("fields.categoryId")}
                        </label>
                        <NativeSelect
                            id="f-category"
                            name="category"
                            defaultValue={categoryFilter}
                            className="w-48"
                        >
                            <option value="">
                                {t("filter.allCategories")}
                            </option>
                            {categories.map((c) => (
                                <option key={c.value} value={c.value}>
                                    {c.label}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="f-status"
                            className="text-sm font-medium"
                        >
                            {t("columns.status")}
                        </label>
                        <NativeSelect
                            id="f-status"
                            name="status"
                            defaultValue={statusFilter ?? ""}
                            className="w-44"
                        >
                            <option value="">{t("filter.allStatuses")}</option>
                            {TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                    {t(`status.${s}`)}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="f-sort" className="text-sm font-medium">
                            {t("filter.sortBy")}
                        </label>
                        <NativeSelect
                            id="f-sort"
                            name="sort"
                            defaultValue={sort}
                            className="w-44"
                        >
                            {SORTS.map((s) => (
                                <option key={s} value={s}>
                                    {t(`filter.sorts.${s}`)}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    <Button type="submit" variant="outline">
                        {t("filter.apply")}
                    </Button>
                    {filtered && (
                        <Button asChild variant="ghost">
                            <Link href="/admin/plans?tab=list">
                                {t("filter.clear")}
                            </Link>
                        </Button>
                    )}
                </form>
                <DataTableCard
                    headingId="plans-list"
                    title={t("listTitle")}
                    count={shown.length}
                    empty={
                        shown.length === 0 ? (
                            <EmptyState
                                icon={ListChecks}
                                headingLevel="h3"
                                title={
                                    filtered
                                        ? t("filter.noMatch")
                                        : t("empty.title")
                                }
                                body={
                                    !filtered && canManage
                                        ? t("empty.body")
                                        : undefined
                                }
                            />
                        ) : undefined
                    }
                    table={
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t("columns.title")}</TableHead>
                                    <TableHead>{t("columns.start")}</TableHead>
                                    <TableHead>{t("columns.end")}</TableHead>
                                    <TableHead>{t("columns.pic")}</TableHead>
                                    <TableHead>{t("columns.status")}</TableHead>
                                    {canManage && (
                                        <TableHead className="text-right">
                                            <span className="sr-only">
                                                {t("columns.actions")}
                                            </span>
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {shown.map((r) => (
                                    <TableRow key={r.id} data-plan={r.id}>
                                        <TableCell className="max-w-64 font-medium">
                                            <Link
                                                href={`/admin/plans/${r.id}`}
                                                title={r.title}
                                                className="block truncate underline underline-offset-4"
                                            >
                                                {r.title}
                                            </Link>
                                            {r.category && (
                                                <span className="text-ink-muted block text-xs font-normal">
                                                    {r.category}
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {formatPlanDate(r.startsAt, locale)}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {formatPlanDate(r.endsAt, locale)}
                                        </TableCell>
                                        <TableCell className="max-w-48 break-words">
                                            {r.pic ?? "—"}
                                        </TableCell>
                                        <TableCell>{status(r)}</TableCell>
                                        {canManage && (
                                            <TableCell>{actions(r)}</TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    }
                    cards={
                        <RowCards>
                            {shown.map((r) => (
                                <RowCard key={r.id}>
                                    <div
                                        data-plan={r.id}
                                        className="flex flex-col gap-1"
                                    >
                                        <Link
                                            href={`/admin/plans/${r.id}`}
                                            className="font-semibold break-words underline underline-offset-4"
                                        >
                                            {r.title}
                                        </Link>
                                        <div>{status(r)}</div>
                                        <p className="text-sm">
                                            {formatPlanTime(r.startsAt, locale)}{" "}
                                            → {formatPlanTime(r.endsAt, locale)}
                                        </p>
                                        <p className="text-ink-muted text-sm">
                                            {[r.category, r.pic]
                                                .filter(Boolean)
                                                .join(" · ") || "—"}
                                        </p>
                                        {actions(r)}
                                    </div>
                                </RowCard>
                            ))}
                        </RowCards>
                    }
                />
            </TabPanel>
        </div>
    );
}
