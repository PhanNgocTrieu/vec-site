"use client";

import { useTranslations } from "next-intl";
import { LOGISTICS_MAX } from "@/lib/validation/sermons";
import { saveLogistics } from "./actions";
import { NameCell } from "./NameCell";

/** The twelve months of a year, each with who is in charge of logistics (decision 80). */
export function LogisticsMonths({
    months,
    canManage,
}: {
    months: { month: string; name: string; person: string }[];
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule.logistics");
    return (
        // The lines between the cells are the grid's own background, in the gaps.
        <ol className="bg-line border-line rounded-b-card grid grid-cols-2 gap-px overflow-hidden border-t sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {months.map(({ month, name, person }) => (
                <li
                    key={month}
                    data-logistics={month}
                    className="bg-surface flex min-w-0 flex-col gap-1 p-3 lg:p-2"
                >
                    <span className="text-heading text-sm font-semibold lg:px-1.5">
                        {name}
                    </span>
                    <NameCell
                        label={t("cellLabel", { month: name })}
                        maxLength={LOGISTICS_MAX}
                        initial={person}
                        canManage={canManage}
                        save={(value) => saveLogistics(month, value)}
                    />
                </li>
            ))}
        </ol>
    );
}
