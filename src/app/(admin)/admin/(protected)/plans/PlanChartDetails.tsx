"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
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

/**
 * The plan name on the timing chart. Clicking it opens a popup with the dates and times
 * (already formatted on the server, Vietnam time) and a link to the plan.
 */
export function PlanChartDetails({
    id,
    title,
    startsAt,
    endsAt,
    location,
    progress,
    tasks,
}: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    location: string | null;
    progress: number | null;
    tasks: number;
}) {
    const t = useTranslations("Plans");
    return (
        <Dialog>
            <DialogTrigger asChild>
                <button
                    type="button"
                    title={title}
                    className="text-heading block max-w-full truncate text-left font-semibold underline-offset-4 hover:underline"
                >
                    {title}
                </button>
            </DialogTrigger>
            <DialogContent closeLabel={t("chart.details.close")}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>
                        {t("chart.details.intro")}
                    </DialogDescription>
                </DialogHeader>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt className="text-ink-muted">{t("fields.startsAt")}</dt>
                    <dd data-plan-starts>{startsAt}</dd>
                    <dt className="text-ink-muted">{t("fields.endsAt")}</dt>
                    <dd data-plan-ends>{endsAt}</dd>
                    {location && (
                        <>
                            <dt className="text-ink-muted">
                                {t("fields.location")}
                            </dt>
                            <dd>{location}</dd>
                        </>
                    )}
                    <dt className="text-ink-muted">{t("columns.tasks")}</dt>
                    <dd>{t("tasksCount", { count: tasks })}</dd>
                </dl>
                {progress !== null && (
                    <ProgressBar
                        value={progress}
                        label={t("overallLabel", { title })}
                    />
                )}
                <DialogFooter>
                    <Button asChild>
                        <Link href={`/admin/plans/${id}`}>
                            {t("chart.details.open")}
                        </Link>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
