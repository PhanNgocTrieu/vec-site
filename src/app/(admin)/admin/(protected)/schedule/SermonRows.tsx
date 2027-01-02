"use client";

import {
    CalendarDays,
    HandHeart,
    HeartHandshake,
    Languages,
    Music,
    UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
    SCHEDULE_FIELDS,
    SERMON_MAX,
    type SermonField,
} from "@/lib/validation/sermons";
import { saveSermonCell } from "./actions";
import { NameCell } from "./NameCell";

export type SermonRowData = {
    sunday: string;
    /** The Sunday as shown ("Sun 1 Mar"). */
    day: string;
} & Record<SermonField, string>;

const ICONS = {
    opening_prayer: HandHeart,
    worship_leader: Music,
    preacher: UserRound,
    interpreter: Languages,
    welcoming: HeartHandshake,
};

const COLUMNS = "lg:grid-cols-[8.5rem_repeat(5,minmax(0,1fr))] lg:gap-0";
const CELL = "lg:border-line lg:border-r lg:last:border-r-0 lg:p-1.5";

function Row({
    row,
    names,
    canManage,
}: {
    row: SermonRowData;
    names: string[];
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule");
    return (
        <li
            data-sunday={row.sunday}
            className={cn("grid gap-2 p-3 lg:p-0", COLUMNS)}
        >
            <p
                className={cn(
                    "text-heading tabular font-semibold",
                    CELL,
                    "lg:px-3 lg:py-3",
                )}
            >
                {row.day}
            </p>
            {SCHEDULE_FIELDS.map((field) => (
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
                    <NameCell
                        label={t("cellLabel", {
                            field: t(`fields.${field}`),
                            day: row.day,
                        })}
                        maxLength={SERMON_MAX[field]}
                        initial={row[field]}
                        names={names}
                        canManage={canManage}
                        save={(value) =>
                            saveSermonCell(row.sunday, field, value)
                        }
                    />
                </div>
            ))}
        </li>
    );
}

/** The Sundays of a month, filled in cell by cell (sermons.manage); text only for readers. */
export function SermonRows({
    rows,
    names,
    canManage,
}: {
    rows: SermonRowData[];
    /** Names offered in every cell. */
    names: string[];
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule");
    return (
        <div className="border-line border-t">
            <div
                aria-hidden
                className={cn(
                    "text-ink-muted border-line hidden border-b text-sm lg:grid",
                    COLUMNS,
                )}
            >
                {(["sunday", ...SCHEDULE_FIELDS] as const).map((field) => {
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
                            {/* No room for it next to the name on a narrow screen. */}
                            <Icon className="hidden size-4 shrink-0 xl:block" />
                            {t(`fields.${field}`)}
                        </span>
                    );
                })}
            </div>
            <ul className="divide-line divide-y">
                {rows.map((row) => (
                    <Row
                        key={row.sunday}
                        row={row}
                        names={names}
                        canManage={canManage}
                    />
                ))}
            </ul>
        </div>
    );
}
