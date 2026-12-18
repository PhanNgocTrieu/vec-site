import { getTranslations } from "next-intl/server";

export type FundChartFund = {
    id: string;
    name: string;
    months: { month: string; income: number; expense: number }[];
};

/**
 * Income and expense of each fund month by month (dashboard, finance reports): one small
 * bar chart per fund, on its own scale, so a small fund stays readable next to a large
 * one. Drawn with plain HTML, no chart library, in the colours of the report's year chart
 * (printed too). The bars are hidden from screen readers; the same figures are in a table
 * under each chart ("Show the figures"), left out with `figures={false}` where the page
 * already has them in a table (the print page).
 */
export async function FundChart({
    funds,
    monthLabel,
    money,
    figures = true,
}: {
    funds: FundChartFund[];
    /** Short month name for a "YYYY-MM-01" month. */
    monthLabel: (month: string) => string;
    money: (amount: number) => string;
    /** The "Show the figures" table under each chart. */
    figures?: boolean;
}) {
    const t = await getTranslations("FundChart");
    const height = (value: number, max: number) =>
        value > 0 ? `max(2px, ${(value / max) * 100}%)` : "0";

    return (
        <div className="flex flex-col gap-4">
            <ul
                aria-hidden="true"
                className="text-ink-muted flex flex-wrap gap-4 text-sm"
            >
                <li className="flex items-center gap-2">
                    <span
                        data-print="color"
                        className="bg-chart-1 size-3 rounded-sm"
                    />
                    {t("income")}
                </li>
                <li className="flex items-center gap-2">
                    <span
                        data-print="color"
                        className="bg-chart-2 size-3 rounded-sm"
                    />
                    {t("expense")}
                </li>
            </ul>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {funds.map((fund) => {
                    const max = Math.max(
                        1,
                        ...fund.months.flatMap((m) => [m.income, m.expense]),
                    );
                    return (
                        <figure
                            key={fund.id}
                            aria-labelledby={`fund-chart-${fund.id}`}
                            className="border-line bg-surface rounded-card flex min-w-0 break-inside-avoid flex-col gap-3 border p-4"
                        >
                            <figcaption
                                id={`fund-chart-${fund.id}`}
                                className="text-ink font-medium"
                            >
                                {fund.name}
                            </figcaption>
                            <div
                                aria-hidden="true"
                                className="border-line flex h-36 items-end gap-1 border-b sm:gap-2"
                            >
                                {fund.months.map((m) => (
                                    <div
                                        key={m.month}
                                        data-bars={m.month}
                                        className="flex h-full flex-1 items-end justify-center gap-0.5"
                                    >
                                        <span
                                            data-print="color"
                                            className="bg-chart-1 w-1/3 max-w-4 rounded-t-sm"
                                            style={{
                                                height: height(m.income, max),
                                            }}
                                        />
                                        <span
                                            data-print="color"
                                            className="bg-chart-2 w-1/3 max-w-4 rounded-t-sm"
                                            style={{
                                                height: height(m.expense, max),
                                            }}
                                        />
                                    </div>
                                ))}
                            </div>
                            <div
                                aria-hidden="true"
                                className="text-ink-muted -mt-2 flex gap-1 text-xs sm:gap-2"
                            >
                                {fund.months.map((m) => (
                                    <span
                                        key={m.month}
                                        className="flex-1 truncate text-center"
                                    >
                                        {monthLabel(m.month)}
                                    </span>
                                ))}
                            </div>
                            {figures && (
                                <details className="text-sm">
                                    <summary className="text-ink-muted hover:text-ink focus-visible:ring-ring cursor-pointer rounded-sm outline-none focus-visible:ring-2">
                                        {t("showFigures")}
                                    </summary>
                                    <table className="mt-2 w-full">
                                        <caption className="sr-only">
                                            {t("tableCaption", {
                                                fund: fund.name,
                                            })}
                                        </caption>
                                        <thead>
                                            <tr className="text-ink-muted text-left">
                                                <th
                                                    scope="col"
                                                    className="py-1"
                                                >
                                                    {t("month")}
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="py-1 text-right"
                                                >
                                                    {t("income")}
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="py-1 text-right"
                                                >
                                                    {t("expense")}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="tabular">
                                            {fund.months.map((m) => (
                                                <tr
                                                    key={m.month}
                                                    className="border-line border-t"
                                                >
                                                    <th
                                                        scope="row"
                                                        className="py-1 text-left font-normal"
                                                    >
                                                        {monthLabel(m.month)}
                                                    </th>
                                                    <td className="py-1 text-right">
                                                        {money(m.income)}
                                                    </td>
                                                    <td className="py-1 text-right">
                                                        {money(m.expense)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </details>
                            )}
                        </figure>
                    );
                })}
            </div>
        </div>
    );
}
