import { getTranslations } from "next-intl/server";
import { formatEventTime } from "@/lib/events/time";
import { cn } from "@/lib/utils";
import { PlanChartDetails } from "./PlanChartDetails";

export type ChartTask = {
    id: string;
    title: string;
    /** Name of the person in charge, or null. */
    pic: string | null;
    /** 0-100. */
    progress: number;
};

export type ChartPlan = {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    location: string | null;
    /** 0-100, or null when the plan has no task yet. */
    progress: number | null;
    tasks: ChartTask[];
};

const MONTH_MS = (year: number, month: number) =>
    Date.UTC(year, month, 1) - 7 * 3_600_000;

/** The moment as a fraction (0-1) of the year, in Vietnam time (UTC+7, no daylight saving). */
function fraction(iso: string, year: number): number {
    const start = MONTH_MS(year, 0);
    const end = MONTH_MS(year + 1, 0);
    return Math.min(1, Math.max(0, (Date.parse(iso) - start) / (end - start)));
}

// Name column, % done, assigned to, then the twelve months.
const GRID =
    "grid grid-cols-[minmax(15rem,1.6fr)_3.5rem_11rem_repeat(12,minmax(2.75rem,1fr))]";

/**
 * Timing chart (spec decision 29): a one-year Gantt. One row per plan with its bar over the
 * months, and one row per task below it (a task has no dates of its own, so its bar spans
 * the plan). Left columns: name, % done, who is in charge. Quarters group the months.
 */
export async function TimingChart({
    year,
    plans,
    locale,
    now,
}: {
    year: number;
    /** The moment the page was made, for the today line. */
    now: Date;
    plans: ChartPlan[];
    locale: string;
}) {
    const t = await getTranslations("Plans");
    const monthName = new Intl.DateTimeFormat(locale, {
        month: "short",
        timeZone: "UTC",
    });
    // Vietnamese month names are too long for a column ("Tháng 1"), so they are T1..T12.
    const months = Array.from({ length: 12 }, (_, m) =>
        locale === "vi"
            ? `T${m + 1}`
            : monthName.format(new Date(Date.UTC(year, m, 1))),
    );
    const nowMs = now.getTime();
    const today =
        nowMs >= MONTH_MS(year, 0) && nowMs < MONTH_MS(year + 1, 0)
            ? fraction(new Date(nowMs).toISOString(), year)
            : null;

    /** The twelve month cells of a row, the bar on them and the today line. */
    const track = (plan: ChartPlan, kind: "plan" | "task") => {
        const from = fraction(plan.startsAt, year) * 100;
        const to = fraction(plan.endsAt, year) * 100;
        return (
            <div role="cell" className="relative col-span-12 h-full min-h-8">
                <div aria-hidden className="absolute inset-0 grid grid-cols-12">
                    {months.map((_, i) => (
                        <span
                            key={i}
                            className={cn(
                                "border-line border-l",
                                // Quarters alternate in tint, like the paper chart.
                                Math.floor(i / 3) % 2 === 1 && "bg-muted/60",
                            )}
                        />
                    ))}
                </div>
                <div
                    aria-hidden
                    data-chart-bar={kind === "plan" ? "" : undefined}
                    data-chart-task-bar={kind === "task" ? "" : undefined}
                    className={cn(
                        "absolute rounded",
                        kind === "plan"
                            ? "bg-primary inset-y-1.5"
                            : "bg-primary/40 inset-y-2.5",
                    )}
                    style={{
                        left: `${from}%`,
                        // Never thinner than a sliver, so a one-day plan shows.
                        width: `max(${Math.max(0, to - from)}%, 6px)`,
                    }}
                />
                {today !== null && (
                    <div
                        aria-hidden
                        className="bg-accent absolute inset-y-0 w-0.5"
                        style={{ left: `${today * 100}%` }}
                    />
                )}
            </div>
        );
    };

    const percent = (n: number | null) => (n === null ? "" : `${n}%`);

    return (
        <section
            aria-labelledby="timing-chart"
            className="border-line bg-surface rounded-card flex flex-col gap-3 border p-4 md:p-6"
        >
            <h2
                id="timing-chart"
                className="text-heading text-xl font-semibold"
            >
                {t("chart.title", { year })}
            </h2>
            <p className="text-ink-muted text-sm">
                {t("chart.caption", { year })}
            </p>
            {plans.length === 0 ? (
                <p className="text-ink-muted text-sm">
                    {t("chart.empty", { year })}
                </p>
            ) : (
                <div className="border-line overflow-x-auto rounded border">
                    <div
                        role="table"
                        aria-label={t("chart.title", { year })}
                        className="min-w-[68rem] text-sm"
                    >
                        <div role="rowgroup">
                            <div
                                role="row"
                                className={cn(
                                    GRID,
                                    "bg-muted text-ink-muted text-xs font-semibold",
                                )}
                            >
                                <span className="col-span-3 row-span-2 flex items-end" />
                                {[1, 2, 3, 4].map((q) => (
                                    <span
                                        key={q}
                                        role="columnheader"
                                        className="border-line col-span-3 border-b border-l py-1 text-center"
                                    >
                                        {t("chart.quarter", { n: q })}
                                    </span>
                                ))}
                            </div>
                            <div
                                role="row"
                                className={cn(
                                    GRID,
                                    "bg-muted text-ink-muted border-line border-b text-xs font-semibold",
                                )}
                            >
                                <span role="columnheader" className="px-3 py-2">
                                    {t("chart.name")}
                                </span>
                                <span role="columnheader" className="px-2 py-2">
                                    {t("chart.done")}
                                </span>
                                <span role="columnheader" className="px-2 py-2">
                                    {t("chart.assigned")}
                                </span>
                                {months.map((m, i) => (
                                    <span
                                        key={i}
                                        role="columnheader"
                                        className="border-line truncate border-l py-2 text-center uppercase"
                                    >
                                        {m}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div role="rowgroup" data-chart-rows>
                            {plans.map((p) => (
                                <div key={p.id} data-chart-plan={p.id}>
                                    <div
                                        role="row"
                                        className={cn(
                                            GRID,
                                            "border-line bg-gold-soft/50 border-b",
                                        )}
                                    >
                                        <span
                                            role="cell"
                                            className="flex min-w-0 flex-col justify-center px-3 py-1"
                                        >
                                            <PlanChartDetails
                                                id={p.id}
                                                title={p.title}
                                                startsAt={formatEventTime(
                                                    p.startsAt,
                                                    locale,
                                                )}
                                                endsAt={formatEventTime(
                                                    p.endsAt,
                                                    locale,
                                                )}
                                                location={p.location}
                                                progress={p.progress}
                                                tasks={p.tasks.length}
                                            />
                                        </span>
                                        <span
                                            role="cell"
                                            className="tabular flex items-center px-2 font-semibold"
                                        >
                                            {percent(p.progress)}
                                        </span>
                                        <span role="cell" />
                                        {track(p, "plan")}
                                    </div>
                                    {p.tasks.map((task) => (
                                        <div
                                            key={task.id}
                                            role="row"
                                            data-chart-task={task.id}
                                            className={cn(
                                                GRID,
                                                "border-line border-b",
                                            )}
                                        >
                                            <span
                                                role="cell"
                                                title={task.title}
                                                className="flex min-w-0 items-center px-3 py-1 pl-6"
                                            >
                                                <span className="truncate">
                                                    {task.title}
                                                </span>
                                            </span>
                                            <span
                                                role="cell"
                                                className="tabular flex items-center px-2"
                                            >
                                                {percent(task.progress)}
                                            </span>
                                            <span
                                                role="cell"
                                                title={task.pic ?? undefined}
                                                className="text-ink-muted flex min-w-0 items-center px-2 text-xs"
                                            >
                                                <span className="truncate">
                                                    {task.pic}
                                                </span>
                                            </span>
                                            {track(p, "task")}
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
