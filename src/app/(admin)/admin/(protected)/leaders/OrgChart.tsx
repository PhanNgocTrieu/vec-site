import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
    chartRows,
    staffPerRow,
    type ChartBox,
    type OrgChartData,
    type OrgColor,
} from "./chart";

const FILL: Record<OrgColor, string> = {
    gold: "bg-org-gold",
    red: "bg-org-red",
    blue: "bg-org-blue",
    green: "bg-org-green",
    teal: "bg-org-teal",
    brown: "bg-org-brown",
    pink: "bg-org-pink",
    purple: "bg-org-purple",
    slate: "bg-org-slate",
};

/** Rows of boxes of one width, each row centred. On a phone: two in a row, the lead first. */
function Rows({ rows, lead }: { rows: ChartBox[][]; lead?: ChartBox }) {
    const most = Math.max(...rows.map((r) => r.length));
    return (
        <div
            className="flex flex-col gap-3"
            style={
                {
                    "--box": `calc((100% - ${(most - 1) * 0.75}rem) / ${most})`,
                } as CSSProperties
            }
        >
            {rows.map((row) => (
                <div
                    key={row[0].id}
                    className="flex flex-wrap justify-center gap-3"
                >
                    {row.map((b) => (
                        <div
                            key={b.id}
                            data-org-box
                            data-color={b.color}
                            className={cn(
                                "flex min-h-14 w-[calc(50%-0.375rem)] items-center justify-center rounded-lg px-2 py-3 text-center text-sm font-semibold text-white md:w-(--box) md:max-w-64",
                                b === lead &&
                                    "max-md:order-first max-md:w-full",
                                FILL[b.color],
                            )}
                        >
                            <span className="min-w-0 break-words">
                                {b.title}
                            </span>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}

/** A block of the chart, with its name. */
function Block({
    name,
    className,
    children,
}: {
    name: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div
            data-org-block
            className={cn(
                "border-line rounded-card flex flex-col gap-3 border p-3 md:p-4",
                className,
            )}
        >
            <h3 className="text-heading text-center font-semibold">{name}</h3>
            {children}
        </div>
    );
}

/**
 * The church as a chart of positions, with nobody's name: Head Unit, Core Team, Staff Team
 * (departments and cell groups), The Assembly, with System Admin beside them. A block with
 * nothing in it is left out.
 */
export async function OrgChart({ chart }: { chart: OrgChartData }) {
    const t = await getTranslations("OrgChart");
    const head = chartRows(chart.headUnit);
    const core = chartRows(chart.core);
    const perRow = staffPerRow(chart);
    const staff = [
        { name: t("departments"), boxes: chart.departments },
        { name: t("cellGroups"), boxes: chart.cellGroups },
    ].filter((g) => g.boxes.length > 0);
    return (
        <div data-org-chart className="flex flex-col gap-3 lg:flex-row">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
                {head.length > 0 && (
                    <Block name={t("headUnit")} className="bg-surface">
                        <Rows rows={head} lead={chart.headUnit.lead} />
                    </Block>
                )}
                {core.length > 0 && (
                    <Block name={t("coreTeam")} className="bg-info-bg">
                        <Rows rows={core} lead={chart.core.lead} />
                    </Block>
                )}
                {staff.length > 0 && (
                    <Block name={t("staffTeam")} className="bg-gold-soft">
                        <div
                            className={cn(
                                "grid gap-3",
                                staff.length > 1 && "xl:grid-cols-2",
                            )}
                        >
                            {staff.map((g) => (
                                <div
                                    key={g.name}
                                    className="bg-surface rounded-card flex flex-col gap-3 p-3"
                                >
                                    <h4 className="text-heading text-center text-sm font-semibold">
                                        {g.name}
                                    </h4>
                                    <Rows
                                        rows={chartRows(
                                            { others: g.boxes },
                                            perRow,
                                        )}
                                    />
                                </div>
                            ))}
                        </div>
                    </Block>
                )}
                <div className="bg-org-sky rounded-card px-3 py-6 text-center font-semibold text-white">
                    {t("assembly")}
                </div>
            </div>
            <div className="bg-org-alert rounded-card flex items-center justify-center px-3 py-4 text-center font-semibold text-white lg:w-36">
                {t("systemAdmin")}
            </div>
        </div>
    );
}
