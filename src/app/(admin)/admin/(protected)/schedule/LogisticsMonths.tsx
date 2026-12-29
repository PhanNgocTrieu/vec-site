"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { saveLogistics } from "./actions";

type Month = {
    month: string;
    name: string;
    groupId: string;
    /** A name typed before groups were chosen from a list; shown until one is chosen. */
    typed: string;
};
type CellGroup = { id: string; name: string; archived: boolean };

/** One month: the cell group is chosen from the list and saved at once. */
function LogisticsMonth({
    value: { month, name, groupId, typed },
    groups,
    canManage,
}: {
    value: Month;
    groups: CellGroup[];
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule");
    const [pending, startTransition] = useTransition();
    const [chosen, setChosen] = useState(groupId);
    const [error, setError] = useState<string | null>(null);

    if (!canManage)
        return (
            <p className="text-sm break-words">
                {groups.find((g) => g.id === groupId)?.name || typed || "-"}
            </p>
        );

    const choose = (next: string) => {
        const before = chosen;
        setChosen(next);
        setError(null);
        startTransition(async () => {
            const res = await saveLogistics(month, next);
            if (res.ok) return;
            setChosen(before);
            setError(res.error);
        });
    };
    return (
        <>
            <NativeSelect
                aria-label={t("logistics.cellLabel", { month: name })}
                aria-busy={pending}
                className="h-9 w-full pr-8 pl-2.5 text-sm"
                value={chosen}
                onChange={(e) => choose(e.target.value)}
            >
                <option value="">{typed || "-"}</option>
                {groups
                    .filter((g) => !g.archived || g.id === groupId)
                    .map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.name}
                        </option>
                    ))}
            </NativeSelect>
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg col-span-full rounded-md p-2 text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}
        </>
    );
}

/** The twelve months of a year, each with the cell group in charge of logistics (decision 81). */
export function LogisticsMonths({
    months,
    groups,
    canManage,
}: {
    months: Month[];
    groups: CellGroup[];
    canManage: boolean;
}) {
    return (
        // The lines between the cells are the grid's own background, in the gaps.
        <ol className="bg-line border-line rounded-b-card grid gap-px overflow-hidden border-t sm:grid-cols-2 lg:grid-cols-4">
            {months.map((value) => (
                <li
                    key={value.month}
                    data-logistics={value.month}
                    className="bg-surface grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-center gap-1.5 p-3 sm:grid-cols-1"
                >
                    <span className="text-heading text-sm font-semibold">
                        {value.name}
                    </span>
                    <LogisticsMonth
                        value={value}
                        groups={groups}
                        canManage={canManage}
                    />
                </li>
            ))}
        </ol>
    );
}
