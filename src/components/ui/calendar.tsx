"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { enGB, vi } from "react-day-picker/locale";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A month calendar (react-day-picker, owner's choice 2026-12-18) in the admin's colours:
 * weeks start on Monday, names in the reader's language.
 */
function Calendar({
    language,
    className,
    classNames,
    ...props
}: React.ComponentProps<typeof DayPicker> & { language: string }) {
    return (
        <DayPicker
            locale={language === "vi" ? vi : enGB}
            weekStartsOn={1}
            showOutsideDays
            className={cn("text-sm", className)}
            classNames={{
                months: "relative flex flex-col",
                month: "flex flex-col gap-3",
                month_caption: "flex h-9 items-center justify-center px-10",
                caption_label: "font-semibold capitalize",
                nav: "absolute inset-x-0 top-0 flex items-center justify-between",
                button_previous: cn(
                    buttonVariants({ variant: "ghost", size: "icon-sm" }),
                ),
                button_next: cn(
                    buttonVariants({ variant: "ghost", size: "icon-sm" }),
                ),
                month_grid: "w-full border-collapse",
                weekdays: "flex",
                weekday:
                    "text-ink-muted w-10 text-center text-xs font-semibold uppercase",
                week: "mt-1 flex",
                day: "size-10 p-0 text-center",
                day_button:
                    "hover:bg-surface-muted focus-visible:ring-ring inline-flex size-10 items-center justify-center rounded-md tabular outline-none focus-visible:ring-2",
                today: "text-gold-text font-bold",
                selected:
                    "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-navy-strong",
                outside: "text-ink-muted/60",
                disabled: "opacity-40",
                hidden: "invisible",
                ...classNames,
            }}
            components={{
                Chevron: ({ orientation }) =>
                    orientation === "left" ? (
                        <ChevronLeft aria-hidden className="size-4" />
                    ) : (
                        <ChevronRight aria-hidden className="size-4" />
                    ),
            }}
            {...props}
        />
    );
}

export { Calendar };
