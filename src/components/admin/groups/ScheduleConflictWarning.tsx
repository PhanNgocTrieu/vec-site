"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { ScheduleConflict } from "@/lib/members/group-schedule";

/**
 * The person is in a department that meets at the same time (004 v1.6, plan D34): a
 * warning, not a refusal. "Add anyway" calls the add again, confirmed.
 */
export function ScheduleConflictWarning({
    conflicts,
    pending,
    onConfirm,
}: {
    conflicts: ScheduleConflict[];
    pending: boolean;
    onConfirm: () => void;
}) {
    const t = useTranslations("Groups.meeting");
    const locale = useLocale();
    const name = (c: ScheduleConflict) =>
        (locale === "vi" ? (c.nameVi ?? c.nameEn) : (c.nameEn ?? c.nameVi)) ??
        "";
    const groups = conflicts
        .map((c) =>
            t("conflictGroup", {
                name: name(c),
                when: t("when", {
                    day: t(`weekdays.${c.meeting.weekday}`),
                    start: c.meeting.start,
                    end: c.meeting.end,
                }),
            }),
        )
        .join("; ");
    return (
        <div
            role="alert"
            className="bg-warning-bg text-warning-fg flex flex-col gap-2 rounded-md p-3 text-sm"
        >
            <p>{t("conflict", { groups })}</p>
            <div>
                <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4"
                    pending={pending}
                    onClick={onConfirm}
                >
                    {t("addAnyway")}
                </Button>
            </div>
        </div>
    );
}
