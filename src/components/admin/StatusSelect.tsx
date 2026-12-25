"use client";

import { useTranslations } from "next-intl";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    STATUS_TONE,
    TASK_STATUSES,
    type TaskStatus,
} from "@/lib/plans/progress";
import { cn } from "@/lib/utils";

const TONE = {
    neutral: "bg-neutral-bg text-neutral-fg",
    warning: "bg-warning-bg text-warning-fg",
    success: "bg-success-bg text-success-fg",
} as const;

/**
 * The one status of tasks and subtasks: To Do, In Progress, Done, each in its colour. A
 * menu for who may change it (`onChange`), the same colours as a badge for who reads.
 */
export function StatusSelect({
    value,
    label,
    onChange,
}: {
    value: TaskStatus;
    label: string;
    onChange?: (value: TaskStatus) => void;
}) {
    const t = useTranslations("Plans.status");
    if (!onChange)
        return <StatusBadge tone={STATUS_TONE[value]} label={t(value)} />;
    return (
        <NativeSelect
            aria-label={label}
            data-status={value}
            className={cn(
                "h-8 w-full min-w-28 rounded-full border-transparent pr-7 pl-3 text-xs font-semibold shadow-none md:text-xs",
                TONE[STATUS_TONE[value]],
            )}
            value={value}
            onChange={(e) => onChange(e.target.value as TaskStatus)}
        >
            {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                    {t(s)}
                </option>
            ))}
        </NativeSelect>
    );
}
