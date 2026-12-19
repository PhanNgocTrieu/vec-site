"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProgressBar } from "@/components/admin/ProgressBar";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { STATUS_TONE, type TaskStatus } from "@/lib/plans/progress";

/**
 * The plan name on the timing chart. Clicking it opens a popup with the dates and times
 * (already formatted on the server, Vietnam time), the people, the tasks and a link to the
 * plan.
 */
export function PlanChartDetails({
    id,
    title,
    status,
    progress,
    startsAt,
    endsAt,
    address,
    object,
    category,
    pic,
    tasks,
}: {
    id: string;
    title: string;
    status: TaskStatus;
    progress: number | null;
    startsAt: string;
    endsAt: string;
    address: string | null;
    object: string | null;
    category: string | null;
    pic: string | null;
    tasks: {
        id: string;
        title: string;
        deadline: string | null;
        pic: string | null;
        progress: number;
    }[];
}) {
    const t = useTranslations("Plans");
    // Controlled, so that opening the plan closes the popup: going back must not show it again.
    const [open, setOpen] = useState(false);
    const row = (label: string, value: string | null) =>
        value && (
            <>
                <dt className="text-ink-muted">{label}</dt>
                <dd className="min-w-0 break-words">{value}</dd>
            </>
        );
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <button
                    type="button"
                    title={title}
                    className="text-heading block max-w-full truncate text-left font-semibold underline-offset-4 hover:underline"
                >
                    {title}
                </button>
            </DialogTrigger>
            <DialogContent
                closeLabel={t("chart.details.close")}
                className="max-w-lg"
            >
                <DialogHeader>
                    <DialogTitle className="break-words">{title}</DialogTitle>
                    <DialogDescription asChild>
                        <div>
                            <StatusBadge
                                tone={STATUS_TONE[status]}
                                label={t(`status.${status}`)}
                            />
                        </div>
                    </DialogDescription>
                </DialogHeader>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt className="text-ink-muted">{t("fields.startsAt")}</dt>
                    <dd data-plan-starts>{startsAt}</dd>
                    <dt className="text-ink-muted">{t("fields.endsAt")}</dt>
                    <dd data-plan-ends>{endsAt}</dd>
                    {row(t("fields.categoryId"), category)}
                    {row(t("fields.picId"), pic)}
                    {row(t("fields.object"), object)}
                    {row(t("fields.address"), address)}
                </dl>
                {progress !== null && (
                    <ProgressBar
                        value={progress}
                        label={t("overallLabel", { title })}
                    />
                )}
                <section
                    aria-label={t("tasksTitle")}
                    className="flex flex-col gap-2"
                >
                    <h3 className="text-heading text-sm font-semibold">
                        {t("tasksTitle")} · {tasks.length}
                    </h3>
                    {tasks.length === 0 ? (
                        <p className="text-ink-muted text-sm">
                            {t("tasksEmpty.readOnly")}
                        </p>
                    ) : (
                        <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                            {tasks.map((x) => (
                                <li
                                    key={x.id}
                                    data-popup-task={x.id}
                                    className="border-line flex flex-col gap-1 rounded-md border p-2 text-sm"
                                >
                                    <span className="font-medium break-words">
                                        {x.title}
                                    </span>
                                    <span className="text-ink-muted text-xs">
                                        {[
                                            x.pic,
                                            x.deadline &&
                                                t("task.deadlineIs", {
                                                    date: x.deadline,
                                                }),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ") || t("task.noPic")}
                                    </span>
                                    <ProgressBar
                                        value={x.progress}
                                        label={t("task.progressLabel", {
                                            title: x.title,
                                        })}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
                <DialogFooter>
                    <Button asChild>
                        <Link
                            href={`/admin/plans/${id}`}
                            onClick={() => setOpen(false)}
                        >
                            {t("chart.details.open")}
                        </Link>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
