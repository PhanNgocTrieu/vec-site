import { getLocale, getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoment } from "@/lib/finance/format";
import type { MonthNotes } from "./data";

/**
 * Whether a month is closed, and every reopening with its reason (006 US8: the monthly
 * report says it was reopened). On the reports page and its print page.
 */
export async function PeriodStatus({
    notes,
    print = false,
}: {
    notes: Pick<MonthNotes, "closed" | "events">;
    print?: boolean;
}) {
    const t = await getTranslations("Finance.reports.status");
    const locale = await getLocale();
    return (
        <div
            data-period-status
            className={
                print
                    ? "flex flex-col gap-1 text-sm"
                    : "border-line bg-surface rounded-card flex flex-col gap-2 border p-4 text-sm md:px-6"
            }
        >
            <p className="flex flex-wrap items-center gap-2">
                <StatusBadge
                    tone={notes.closed ? "neutral" : "success"}
                    label={notes.closed ? t("closed") : t("open")}
                />
                {notes.closed &&
                    t("closedBy", {
                        time: formatMoment(notes.closed.at, locale),
                        name: notes.closed.by ?? t("someone"),
                    })}
            </p>
            {notes.events
                .filter((e) => e.action === "reopen")
                .map((e) => (
                    <p key={e.id} data-reopened className="text-warning-fg">
                        {t("reopenedBy", {
                            time: formatMoment(e.at, locale),
                            name: e.by ?? t("someone"),
                            reason: e.reason ?? "",
                        })}
                    </p>
                ))}
        </div>
    );
}
