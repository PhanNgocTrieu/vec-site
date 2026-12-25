"use client";

import {
    BookOpen,
    CalendarDays,
    Languages,
    Type,
    UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SERMON_MAX, type SermonField } from "@/lib/validation/sermons";
import { saveSermonCell } from "./actions";

export type SermonRowData = {
    sunday: string;
    /** The Sunday as shown ("Sun 1 Mar"). */
    day: string;
} & Record<SermonField, string>;

const FIELDS: SermonField[] = ["title", "scripture", "preacher", "interpreter"];
const ICONS = {
    title: Type,
    scripture: BookOpen,
    preacher: UserRound,
    interpreter: Languages,
};

const COLUMNS =
    "lg:grid-cols-[8.5rem_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-0";
const CELL = "lg:border-line lg:border-r lg:last:border-r-0 lg:p-1.5";

function Row({ row, canManage }: { row: SermonRowData; canManage: boolean }) {
    const t = useTranslations("SermonSchedule");
    const [pending, startTransition] = useTransition();
    const [values, setValues] = useState(row);
    /** What the database holds, so leaving an untouched cell saves nothing. */
    const [saved, setSaved] = useState(row);
    const [error, setError] = useState<string | null>(null);

    const save = (field: SermonField) => {
        const value = values[field].trim();
        const before = saved[field];
        if (value === before) return;
        setSaved((s) => ({ ...s, [field]: value }));
        setError(null);
        startTransition(async () => {
            const res = await saveSermonCell(row.sunday, field, value);
            if (res.ok) return;
            setSaved((s) => ({ ...s, [field]: before }));
            setError(res.error);
        });
    };

    return (
        <li data-sunday={row.sunday} aria-busy={pending}>
            <div className={cn("grid gap-2 p-3 lg:p-0", COLUMNS)}>
                <p
                    className={cn(
                        "text-heading tabular font-semibold",
                        CELL,
                        "lg:px-3 lg:py-3",
                    )}
                >
                    {row.day}
                </p>
                {FIELDS.map((field) => (
                    <div
                        key={field}
                        className={cn("flex min-w-0 flex-col gap-1", CELL)}
                    >
                        <span
                            aria-hidden
                            className="text-ink-muted text-xs lg:hidden"
                        >
                            {t(`fields.${field}`)}
                        </span>
                        {canManage ? (
                            <Input
                                aria-label={t("cellLabel", {
                                    field: t(`fields.${field}`),
                                    day: row.day,
                                })}
                                list={
                                    field === "preacher" ||
                                    field === "interpreter"
                                        ? "people-suggestions"
                                        : undefined
                                }
                                maxLength={SERMON_MAX[field]}
                                placeholder="-"
                                className="lg:hover:border-input lg:focus-visible:border-ring h-9 text-sm md:text-sm lg:border-transparent lg:bg-transparent lg:shadow-none dark:lg:bg-transparent"
                                value={values[field]}
                                onChange={(e) =>
                                    setValues((v) => ({
                                        ...v,
                                        [field]: e.target.value,
                                    }))
                                }
                                onBlur={() => save(field)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter")
                                        e.currentTarget.blur();
                                }}
                            />
                        ) : (
                            <p className="text-sm break-words lg:px-1.5 lg:py-1.5">
                                {values[field] || "-"}
                            </p>
                        )}
                    </div>
                ))}
            </div>
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg m-2 rounded-md p-2 text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}
        </li>
    );
}

/**
 * The Sundays of a month, filled in cell by cell (sermons.manage); text only for readers.
 * `names` are suggestions for the preacher and the interpreter: any name can be typed.
 */
export function SermonRows({
    rows,
    names,
    canManage,
}: {
    rows: SermonRowData[];
    names: string[];
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule");
    return (
        <div className="border-line border-t">
            {canManage && (
                <datalist id="people-suggestions">
                    {names.map((name) => (
                        <option key={name} value={name} />
                    ))}
                </datalist>
            )}
            <div
                aria-hidden
                className={cn(
                    "text-ink-muted border-line hidden border-b text-sm lg:grid",
                    COLUMNS,
                )}
            >
                {(["sunday", ...FIELDS] as const).map((field) => {
                    const Icon =
                        field === "sunday" ? CalendarDays : ICONS[field];
                    return (
                        <span
                            key={field}
                            className={cn(
                                "flex items-center gap-2",
                                CELL,
                                "lg:px-3 lg:py-2",
                            )}
                        >
                            <Icon className="size-4 shrink-0" />
                            {t(`fields.${field}`)}
                        </span>
                    );
                })}
            </div>
            <ul className="divide-line divide-y">
                {rows.map((row) => (
                    <Row key={row.sunday} row={row} canManage={canManage} />
                ))}
            </ul>
        </div>
    );
}
