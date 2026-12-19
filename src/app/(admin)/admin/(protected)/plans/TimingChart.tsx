import { getTranslations } from "next-intl/server";
import { formatEventTime } from "@/lib/events/time";
import { cn } from "@/lib/utils";
import Link from "next/link";

export type ChartPlan = {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    /** 0-100, or null when the plan has no task yet. */
    progress: number | null;
};

/** The moment as a fraction (0-1) of the year, in Vietnam time (UTC+7, no daylight saving). */
function fraction(iso: string, year: number): number {
    const start = Date.UTC(year, 0, 1) - 7 * 3_600_000;
    const end = Date.UTC(year + 1, 0, 1) - 7 * 3_600_000;
    return Math.min(1, Math.max(0, (Date.parse(iso) - start) / (end - start)));
}

/**
 * Timing chart (spec decision 29): the plans of one year on a twelve-month line, one bar
 * per plan. The title and the dates are written on every row, so the bars are a picture
 * of text that is already there.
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
    // Month numbers, so the labels fit a phone in either language.
    const months = Array.from({ length: 12 }, (_, m) => String(m + 1));
    const yearStart = Date.UTC(year, 0, 1) - 7 * 3_600_000;
    const yearEnd = Date.UTC(year + 1, 0, 1) - 7 * 3_600_000;
    const nowMs = now.getTime();
    const today =
        nowMs >= yearStart && nowMs < yearEnd
            ? fraction(new Date(nowMs).toISOString(), year)
            : null;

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
                <>
                    <div
                        aria-hidden
                        className="text-ink-muted grid grid-cols-12 text-center text-xs"
                    >
                        {months.map((m, i) => (
                            <span key={i} className="truncate">
                                {m}
                            </span>
                        ))}
                    </div>
                    <ol className="flex flex-col gap-3">
                        {plans.map((p) => {
                            const from = fraction(p.startsAt, year) * 100;
                            const to = fraction(p.endsAt, year) * 100;
                            return (
                                <li
                                    key={p.id}
                                    data-chart-plan={p.id}
                                    className="flex flex-col gap-1"
                                >
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                        <Link
                                            href={`/admin/plans/${p.id}`}
                                            className="text-heading font-semibold underline-offset-4 hover:underline"
                                        >
                                            {p.title}
                                        </Link>
                                        <span className="text-ink-muted text-xs">
                                            {formatEventTime(
                                                p.startsAt,
                                                locale,
                                            )}{" "}
                                            →{" "}
                                            {formatEventTime(p.endsAt, locale)}
                                        </span>
                                    </div>
                                    <div
                                        aria-hidden
                                        className="bg-muted relative h-4 overflow-hidden rounded"
                                    >
                                        <div className="absolute inset-y-0 grid w-full grid-cols-12">
                                            {Array.from(
                                                { length: 12 },
                                                (_, i) => (
                                                    <span
                                                        key={i}
                                                        className={cn(
                                                            "border-line h-full border-l",
                                                            i === 0 &&
                                                                "border-l-0",
                                                        )}
                                                    />
                                                ),
                                            )}
                                        </div>
                                        <div
                                            data-chart-bar
                                            className="bg-primary absolute inset-y-0.5 rounded"
                                            style={{
                                                left: `${from}%`,
                                                // Never thinner than a sliver, so a one-day plan shows.
                                                width: `max(${Math.max(0, to - from)}%, 6px)`,
                                            }}
                                        />
                                        {today !== null && (
                                            <div
                                                className="bg-accent absolute inset-y-0 w-0.5"
                                                style={{
                                                    left: `${today * 100}%`,
                                                }}
                                            />
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </>
            )}
        </section>
    );
}
