"use client";

import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CalendarItem, CalendarKind } from "./data";

/** One colour per kind; the kind is also written (legend, detail, screen readers). */
const KIND_CLASSES: Record<CalendarKind, string> = {
    plan: "bg-info-bg text-info-fg border-info-dot",
    ministry: "bg-warning-bg text-warning-fg border-warning-dot",
    small_group: "bg-success-bg text-success-fg border-success-dot",
};
const KINDS = Object.keys(KIND_CLASSES) as CalendarKind[];

/** ISO weekday (1 = Monday … 7 = Sunday) of a "YYYY-MM-DD" date. */
function weekdayOf(date: string): number {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return day === 0 ? 7 : day;
}

/**
 * The month as a grid (from md) or a list of days (phones). Clicking an item shows its
 * details; double-clicking opens the page where it is edited (decision 23), and so does
 * Enter on a focused item. Nothing is edited on the calendar.
 */
export function CalendarView({
    days,
    items,
    today,
}: {
    days: string[];
    items: CalendarItem[];
    today: string;
}) {
    const t = useTranslations("Calendar");
    const locale = useLocale();
    const router = useRouter();
    const [selected, setSelected] = useState<CalendarItem | null>(null);
    const tag = locale === "vi" ? "vi-VN" : "en-GB";
    const format = (date: string, options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...options }).format(
            new Date(`${date}T00:00:00Z`),
        );
    const byDay = new Map<string, CalendarItem[]>();
    for (const item of items) {
        byDay.set(item.date, [...(byDay.get(item.date) ?? []), item]);
    }
    const time = (item: CalendarItem) =>
        item.allDay ? "" : item.end ? `${item.start}–${item.end}` : item.start;
    // Monday to Sunday names, from a week known to start on a Monday.
    const weekdays = Array.from({ length: 7 }, (_, i) =>
        format(`2024-01-0${i + 1}`, { weekday: "short" }),
    );

    const entry = (item: CalendarItem, compact: boolean) => (
        <Link
            href={item.href}
            data-calendar-item={item.kind}
            aria-current={selected?.key === item.key ? "true" : undefined}
            // A mouse click selects; Enter (detail 0) follows the link.
            onClick={(e) => {
                if (e.detail === 0) return;
                e.preventDefault();
                setSelected(item);
            }}
            onDoubleClick={() => router.push(item.href)}
            className={cn(
                "focus-visible:ring-ring block rounded-sm border-l-4 px-1.5 py-1 text-xs outline-none focus-visible:ring-2",
                KIND_CLASSES[item.kind],
                selected?.key === item.key && "ring-ring ring-2",
                !compact && "px-3 py-2 text-sm",
            )}
        >
            <span className="tabular font-semibold">{time(item)}</span>{" "}
            <span className={cn(compact && "line-clamp-2 break-words")}>
                {item.title}
            </span>
            <span className="sr-only">, {t(`kinds.${item.kind}`)}</span>
        </Link>
    );

    const offset = weekdayOf(days[0]) - 1;

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <ul className="flex flex-wrap gap-3 text-sm">
                    {KINDS.map((kind) => (
                        <li key={kind} className="flex items-center gap-2">
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "size-3 rounded-sm border-l-4",
                                    KIND_CLASSES[kind],
                                )}
                            />
                            {t(`kinds.${kind}`)}
                        </li>
                    ))}
                </ul>
                <p className="text-ink-muted text-sm">{t("hint")}</p>
            </div>

            <div aria-live="polite">
                {selected && (
                    <section
                        aria-label={t("selected")}
                        className="border-line bg-surface shadow-card rounded-card flex flex-wrap items-start justify-between gap-3 border p-4"
                    >
                        <div className="flex min-w-0 flex-col gap-1">
                            <p className="text-ink-muted text-xs font-semibold tracking-wide uppercase">
                                {t(`kinds.${selected.kind}`)}
                            </p>
                            <p className="text-heading font-semibold break-words">
                                {selected.title}
                            </p>
                            <p className="text-ink text-sm">
                                {format(selected.date, {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                })}{" "}
                                · {time(selected)}
                                {selected.location && ` · ${selected.location}`}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button asChild size="sm">
                                <Link href={selected.href}>
                                    {t(`open.${selected.kind}`)}
                                </Link>
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t("close")}
                                onClick={() => setSelected(null)}
                            >
                                <X aria-hidden />
                            </Button>
                        </div>
                    </section>
                )}
            </div>

            {/* From md: the month grid, Monday first. */}
            <div className="border-line bg-surface rounded-card hidden overflow-hidden border md:block">
                <div className="bg-surface-muted text-ink-muted grid grid-cols-7 text-center text-xs font-semibold">
                    {weekdays.map((d) => (
                        <div key={d} className="py-2">
                            {d}
                        </div>
                    ))}
                </div>
                <ol className="grid grid-cols-7">
                    {Array.from({ length: offset }, (_, i) => (
                        <li
                            key={`blank-${i}`}
                            aria-hidden="true"
                            className="border-line bg-canvas border-t border-r"
                        />
                    ))}
                    {days.map((date) => (
                        <li
                            key={date}
                            data-day={date}
                            className="border-line flex min-h-28 min-w-0 flex-col gap-1 border-t border-r p-1.5"
                        >
                            <span
                                className={cn(
                                    "tabular self-start rounded-full px-1.5 text-xs font-semibold",
                                    date === today
                                        ? "bg-primary text-primary-foreground"
                                        : "text-ink-muted",
                                )}
                            >
                                <span className="sr-only">
                                    {format(date, {
                                        weekday: "long",
                                        day: "numeric",
                                        month: "long",
                                    })}
                                </span>
                                <span aria-hidden="true">
                                    {Number(date.slice(8))}
                                </span>
                            </span>
                            {byDay.has(date) && (
                                <ul className="flex flex-col gap-1">
                                    {byDay.get(date)!.map((item) => (
                                        <li key={item.key}>
                                            {entry(item, true)}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    ))}
                </ol>
            </div>

            {/* Phones: only the days that have something. */}
            <div className="flex flex-col gap-4 md:hidden">
                {days.filter((d) => byDay.has(d)).length === 0 && (
                    <p className="text-ink-muted text-sm">{t("empty")}</p>
                )}
                {days
                    .filter((d) => byDay.has(d))
                    .map((date) => (
                        <section
                            key={date}
                            aria-labelledby={`day-${date}`}
                            className="flex flex-col gap-2"
                        >
                            <h2
                                id={`day-${date}`}
                                className={cn(
                                    "text-sm font-semibold",
                                    date === today
                                        ? "text-heading"
                                        : "text-ink",
                                )}
                            >
                                {format(date, {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                })}
                                {date === today && ` · ${t("today")}`}
                            </h2>
                            <ul className="flex flex-col gap-2">
                                {byDay.get(date)!.map((item) => (
                                    <li key={item.key}>{entry(item, false)}</li>
                                ))}
                            </ul>
                        </section>
                    ))}
            </div>
        </div>
    );
}
