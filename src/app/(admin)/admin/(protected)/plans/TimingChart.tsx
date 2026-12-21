import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import {
    dayOfYear,
    daysInYear,
    formatDay,
    formatPlanTime,
} from "@/lib/plans/format";
import type { TaskStatus } from "@/lib/plans/progress";
import { PlanChartDetails } from "./PlanChartDetails";
import { ScrollToToday } from "./ScrollToToday";

export type ChartTask = {
    id: string;
    title: string;
    deadline: string | null;
    pic: string | null;
    progress: number;
};

export type ChartPlan = {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    address: string | null;
    object: string | null;
    category: string | null;
    pic: string | null;
    status: TaskStatus;
    /** 0-100, or null when the plan has no task yet. */
    progress: number | null;
    tasks: ChartTask[];
};

/** Width of one day, the width of the name column (px). */
const DAY = 28;
const NAME = 288;

const BAR_COLOUR: Record<TaskStatus, string> = {
    todo: "bg-neutral-dot",
    in_progress: "bg-warning-dot",
    done: "bg-success-dot",
};

/**
 * Timing chart (spec decision 34): one row per plan, one column per day from 1 January to
 * 31 December, scrolling sideways. A plan is an arrow from its first to its last day,
 * coloured by status. Only the plan name is written on the row; clicking it opens the
 * dates, the people and the tasks of the plan.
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
    const total = daysInYear(year);
    const width = total * DAY;
    const monthName = new Intl.DateTimeFormat(
        locale === "vi" ? "vi-VN" : "en-GB",
        {
            month: "long",
            timeZone: "UTC",
        },
    );
    const months = Array.from({ length: 12 }, (_, m) => ({
        label:
            locale === "vi"
                ? `Tháng ${m + 1}`
                : monthName.format(new Date(Date.UTC(year, m, 1))),
        days: new Date(Date.UTC(year, m + 1, 0)).getUTCDate(),
    }));
    const todayIndex = dayOfYear(now.toISOString(), year);
    const today = todayIndex >= 0 && todayIndex < total ? todayIndex : null;

    const grid = (
        <div
            aria-hidden
            className="absolute inset-y-0 right-0"
            style={{
                left: NAME,
                backgroundImage:
                    "repeating-linear-gradient(to right, transparent 0, transparent calc(var(--day) - 1px), var(--line) calc(var(--day) - 1px), var(--line) var(--day))",
                ["--day" as string]: `${DAY}px`,
                opacity: 0.5,
            }}
        />
    );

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
            <ul
                aria-label={t("status.legend")}
                className="text-ink-muted flex flex-wrap gap-x-4 gap-y-1 text-xs"
            >
                {(["todo", "in_progress", "done"] as const).map((s) => (
                    <li key={s} className="flex items-center gap-1.5">
                        <span
                            aria-hidden
                            className={cn("size-2.5 rounded-sm", BAR_COLOUR[s])}
                        />
                        {t(`status.${s}`)}
                    </li>
                ))}
            </ul>
            {plans.length === 0 ? (
                <p className="text-ink-muted text-sm">
                    {t("chart.empty", { year })}
                </p>
            ) : (
                <div
                    data-chart-scroll
                    className="border-line overflow-x-auto rounded border"
                >
                    <ScrollToToday
                        offset={today === null ? null : NAME + today * DAY}
                    />
                    <div
                        role="table"
                        aria-label={t("chart.title", { year })}
                        style={{ width: NAME + width }}
                    >
                        <div role="rowgroup" className="bg-muted">
                            <div role="row" className="flex">
                                <span
                                    role="columnheader"
                                    className="bg-muted text-ink-muted sticky left-0 z-20 flex items-end px-3 py-1 text-xs font-semibold"
                                    style={{ width: NAME, minWidth: NAME }}
                                >
                                    {t("columns.title")}
                                </span>
                                {months.map((m) => (
                                    <span
                                        key={m.label}
                                        role="columnheader"
                                        className="border-line text-heading border-l py-1 text-xs font-semibold"
                                        style={{ width: m.days * DAY }}
                                    >
                                        {/* Stays in view beside the names while the month is on screen. */}
                                        <span
                                            className="sticky inline-block px-2"
                                            style={{ left: NAME }}
                                        >
                                            {m.label}
                                        </span>
                                    </span>
                                ))}
                            </div>
                            <div
                                aria-hidden
                                className="border-line flex border-b"
                            >
                                <span
                                    className="bg-muted sticky left-0 z-20"
                                    style={{ width: NAME, minWidth: NAME }}
                                />
                                {months.flatMap((m) =>
                                    Array.from({ length: m.days }, (_, i) => (
                                        <span
                                            key={`${m.label}-${i}`}
                                            className="text-ink-muted tabular py-1 text-center text-[11px]"
                                            style={{ width: DAY }}
                                        >
                                            {i + 1}
                                        </span>
                                    )),
                                )}
                            </div>
                        </div>
                        <div role="rowgroup">
                            {plans.map((p) => {
                                const from = Math.max(
                                    0,
                                    dayOfYear(p.startsAt, year),
                                );
                                const to = Math.min(
                                    total - 1,
                                    dayOfYear(p.endsAt, year),
                                );
                                return (
                                    <div
                                        key={p.id}
                                        role="row"
                                        data-chart-plan={p.id}
                                        className="border-line relative flex h-12 items-center border-b"
                                    >
                                        {grid}
                                        <span
                                            role="cell"
                                            className="bg-surface sticky left-0 z-10 flex h-full min-w-0 items-center px-3"
                                            style={{
                                                width: NAME,
                                                minWidth: NAME,
                                            }}
                                        >
                                            <PlanChartDetails
                                                id={p.id}
                                                title={p.title}
                                                status={p.status}
                                                progress={p.progress}
                                                startsAt={formatPlanTime(
                                                    p.startsAt,
                                                    locale,
                                                )}
                                                endsAt={formatPlanTime(
                                                    p.endsAt,
                                                    locale,
                                                )}
                                                address={p.address}
                                                object={p.object}
                                                category={p.category}
                                                pic={p.pic}
                                                tasks={p.tasks.map((x) => ({
                                                    id: x.id,
                                                    title: x.title,
                                                    deadline: x.deadline
                                                        ? formatDay(
                                                              x.deadline,
                                                              locale,
                                                          )
                                                        : null,
                                                    pic: x.pic,
                                                    progress: x.progress,
                                                }))}
                                            />
                                        </span>
                                        <span
                                            role="cell"
                                            // Above the today line, so the line never cuts an arrow.
                                            className="relative z-[1] block h-full flex-1"
                                        >
                                            <span
                                                aria-hidden
                                                data-chart-bar
                                                className={cn(
                                                    "absolute top-1/2 h-5 -translate-y-1/2",
                                                    BAR_COLOUR[p.status],
                                                )}
                                                style={{
                                                    left: from * DAY + 2,
                                                    width: Math.max(
                                                        (to - from + 1) * DAY -
                                                            4,
                                                        12,
                                                    ),
                                                    // An arrow: the last days narrow to a point.
                                                    clipPath:
                                                        "polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)",
                                                }}
                                            />
                                        </span>
                                        {today !== null && (
                                            <span
                                                aria-hidden
                                                className="bg-accent absolute inset-y-0 w-0.5"
                                                style={{
                                                    left:
                                                        NAME +
                                                        today * DAY +
                                                        DAY / 2,
                                                }}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
