"use client";

import { CalendarDays, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
    useController,
    type Control,
    type FieldPath,
    type FieldValues,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// Date and time fields for every admin form (owner, 2026-12-18), instead of the
// browser's own inputs. A date is typed as dd/mm/yyyy or picked on a month calendar; a
// time is typed or picked from a list every 15 minutes. Values stay in the forms' formats
// ("2026-12-19", "19:30", "2026-12-19T19:30"), so the schemas and actions do not change.

/** "2026-12-19" from "19/12/2026", "19-12-2026", "19.12.2026", "19122026" or itself. */
export function parseDate(text: string): string | null {
    const s = text.trim();
    let d: number, m: number, y: number;
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    const dmy = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/.exec(s);
    const packed = /^(\d{2})(\d{2})(\d{4})$/.exec(s);
    if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
    else if (dmy) [d, m, y] = [+dmy[1], +dmy[2], +dmy[3]];
    else if (packed) [d, m, y] = [+packed[1], +packed[2], +packed[3]];
    else return null;
    const date = new Date(Date.UTC(y, m - 1, d));
    if (
        date.getUTCFullYear() !== y ||
        date.getUTCMonth() !== m - 1 ||
        date.getUTCDate() !== d
    )
        return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "19:30" from "19:30", "1930", "7:30", "7h30", "19h" or "7". */
export function parseTime(text: string): string | null {
    const s = text.trim().toLowerCase();
    const m =
        /^(\d{1,2})(?:[:h.]?(\d{2}))?h?$/.exec(s) ??
        /^(\d{1,2})[:h.](\d{1,2})$/.exec(s);
    if (!m) return null;
    const h = +m[1];
    const min = m[2] === undefined ? 0 : +m[2];
    if (h > 23 || min > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

const showDate = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};
const toDate = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined;
};
const fromDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Every 15 minutes of the day (owner's choice). */
const TIMES = Array.from({ length: 96 }, (_, i) => {
    const h = Math.floor(i / 4);
    return `${String(h).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`;
});

type Aria = {
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
};

/** Text that follows a value set from outside (form reset) but keeps what is typed. */
function useText(value: string, show: (v: string) => string) {
    const [seen, setSeen] = useState(value);
    const [text, setText] = useState(show(value));
    if (value !== seen) {
        setSeen(value);
        setText(show(value));
    }
    return [text, setText] as const;
}

/** A date: typed as dd/mm/yyyy, or picked on the calendar. Value "yyyy-mm-dd" or "". */
export function DateInput({
    id,
    value,
    onChange,
    onBlur,
    label,
    className,
    ...aria
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    /** The field's name, for the calendar button ("Open calendar: Date"). */
    label: string;
    className?: string;
} & Aria) {
    const t = useTranslations("DateTime");
    const locale = useLocale();
    const [open, setOpen] = useState(false);
    const [text, setText] = useText(value, showDate);
    const commit = (raw: string) => {
        // An unreadable date stays as typed, so the form's check reports it.
        onChange(raw.trim() === "" ? "" : (parseDate(raw) ?? raw));
    };
    const selected = toDate(value);
    const weekday =
        selected &&
        new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
            weekday: "long",
        }).format(selected);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <div className={cn("flex flex-col gap-1", className)}>
                <PopoverAnchor asChild>
                    <div className="relative">
                        <Input
                            id={id}
                            value={text}
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder={t("datePlaceholder")}
                            className="h-10 pr-11"
                            onChange={(e) => setText(e.target.value)}
                            onBlur={() => {
                                commit(text);
                                onBlur?.();
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") commit(text);
                            }}
                            {...aria}
                        />
                        <PopoverTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="absolute top-1/2 right-1 -translate-y-1/2"
                                aria-label={t("openCalendar", { label })}
                            >
                                <CalendarDays aria-hidden />
                            </Button>
                        </PopoverTrigger>
                    </div>
                </PopoverAnchor>
                {weekday && (
                    <span className="text-ink-muted text-xs capitalize">
                        {weekday}
                    </span>
                )}
            </div>
            <PopoverContent>
                <Calendar
                    language={locale}
                    mode="single"
                    selected={selected}
                    defaultMonth={selected}
                    onSelect={(d) => {
                        if (d) onChange(fromDate(d));
                        setOpen(false);
                    }}
                    autoFocus
                />
                <div className="border-line mt-2 flex justify-between gap-2 border-t pt-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            onChange(fromDate(new Date()));
                            setOpen(false);
                        }}
                    >
                        {t("today")}
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            onChange("");
                            setOpen(false);
                        }}
                    >
                        {t("clear")}
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}

/** A time: typed ("19:30", "1930", "7h30") or picked every 15 minutes. Value "HH:MM". */
export function TimeInput({
    id,
    value,
    onChange,
    onBlur,
    label,
    className,
    ...aria
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    label: string;
    className?: string;
    "aria-label"?: string;
} & Aria) {
    const t = useTranslations("DateTime");
    const [open, setOpen] = useState(false);
    const [text, setText] = useText(value, (v) => v);
    const commit = (raw: string) =>
        onChange(raw.trim() === "" ? "" : (parseTime(raw) ?? raw));
    const near = value || "08:00";

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverAnchor asChild>
                <div className={cn("relative", className)}>
                    <Input
                        id={id}
                        value={text}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={t("timePlaceholder")}
                        className="h-10 pr-11"
                        onChange={(e) => setText(e.target.value)}
                        onBlur={() => {
                            commit(text);
                            onBlur?.();
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") commit(text);
                        }}
                        {...aria}
                    />
                    <PopoverTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="absolute top-1/2 right-1 -translate-y-1/2"
                            aria-label={t("openTimes", { label })}
                        >
                            <Clock aria-hidden />
                        </Button>
                    </PopoverTrigger>
                </div>
            </PopoverAnchor>
            <PopoverContent className="w-36 p-1">
                <ul
                    aria-label={t("times", { label })}
                    className="flex max-h-64 flex-col overflow-y-auto"
                >
                    {TIMES.map((time) => (
                        <li key={time}>
                            <button
                                type="button"
                                // The chosen time (or 08:00) is shown in the middle.
                                ref={(el) => {
                                    if (el && time === near)
                                        el.scrollIntoView({ block: "center" });
                                }}
                                aria-pressed={time === value}
                                className={cn(
                                    "hover:bg-surface-muted focus-visible:ring-ring tabular w-full rounded-md px-3 py-1.5 text-left text-sm outline-none focus-visible:ring-2",
                                    time === value &&
                                        "bg-primary text-primary-foreground hover:bg-navy-strong",
                                )}
                                onClick={() => {
                                    onChange(time);
                                    setOpen(false);
                                }}
                            >
                                {time}
                            </button>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
}

type Bound<T extends FieldValues, R extends FieldValues = T> = {
    /** The form's control (R: its values after the schema's transforms). */
    control: Control<T, unknown, R>;
    name: FieldPath<T>;
    id: string;
    label: string;
    className?: string;
} & Aria;

/** DateInput bound to a react-hook-form field ("yyyy-mm-dd" or ""). */
export function DateField<T extends FieldValues, R extends FieldValues = T>({
    control,
    name,
    ...props
}: Bound<T, R>) {
    const { field } = useController({ control, name });
    return (
        <DateInput
            value={(field.value as string | null) ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            {...props}
        />
    );
}

/** TimeInput bound to a react-hook-form field ("HH:MM" or ""). */
export function TimeField<T extends FieldValues, R extends FieldValues = T>({
    control,
    name,
    ...props
}: Bound<T, R>) {
    const { field } = useController({ control, name });
    return (
        <TimeInput
            value={(field.value as string | null) ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            {...props}
        />
    );
}

/**
 * A date and a time side by side, bound to one field ("yyyy-mm-ddTHH:MM" or ""). With
 * only one of the two the value is incomplete, so the form's check asks for the other.
 */
export function DateTimeField<
    T extends FieldValues,
    R extends FieldValues = T,
>({ control, name, id, label, className, ...aria }: Bound<T, R>) {
    const t = useTranslations("DateTime");
    const { field } = useController({ control, name });
    const value = (field.value as string | null) ?? "";
    // Like a native datetime-local input, the form only holds a complete value: a date
    // without a time (or the reverse) stays here and the form sees "" until both are set,
    // so no "time required" message flashes while the second half is being typed.
    const split = (v: string) => {
        const [d = "", time = ""] = v.split("T");
        return [d, time] as const;
    };
    const [seen, setSeen] = useState(value);
    const [[datePart, timePart], setParts] = useState(split(value));
    if (value !== seen) {
        setSeen(value);
        setParts(split(value));
    }
    const set = (d: string, time: string) => {
        setParts([d, time]);
        const next = d !== "" && time !== "" ? `${d}T${time}` : "";
        if (next !== value) {
            setSeen(next);
            field.onChange(next);
        }
    };
    return (
        <div className={cn("flex flex-wrap items-start gap-2", className)}>
            <DateInput
                id={id}
                label={label}
                value={datePart}
                onChange={(d) => set(d, timePart)}
                onBlur={field.onBlur}
                className="w-44"
                {...aria}
            />
            <TimeInput
                id={`${id}-time`}
                label={label}
                aria-label={t("timeOf", { label })}
                value={timePart}
                onChange={(time) => set(datePart, time)}
                onBlur={field.onBlur}
                className="w-32"
                {...aria}
            />
        </div>
    );
}
