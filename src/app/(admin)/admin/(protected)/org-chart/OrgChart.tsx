import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { coreRow, type OrgChartData, type OrgColor } from "./data";

const FILL: Record<OrgColor, string> = {
    red: "bg-org-red",
    blue: "bg-org-blue",
    green: "bg-org-green",
    teal: "bg-org-teal",
    brown: "bg-org-brown",
    pink: "bg-org-pink",
    purple: "bg-org-purple",
    slate: "bg-org-slate",
};

function Box({
    color,
    title,
    names,
    className,
}: {
    color: string;
    title: string;
    names: string[];
    className?: string;
}) {
    return (
        <div
            data-org-box
            data-color={color.replace("bg-org-", "")}
            className={cn(
                "flex min-w-36 flex-1 flex-col items-center justify-center rounded-lg px-3 py-3 text-center text-sm text-white",
                color,
                className,
            )}
        >
            <span className="font-semibold break-words">{title}</span>
            {names.length > 0 && (
                <span className="break-words">({names.join(" & ")})</span>
            )}
        </div>
    );
}

/** A level of the chart, with its name. */
function Level({
    name,
    className,
    children,
}: {
    name: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section
            aria-label={name}
            className={cn(
                "border-line rounded-card flex flex-col gap-3 border p-3 md:p-4",
                className,
            )}
        >
            <h2 className="text-heading font-semibold">{name}</h2>
            {children}
        </section>
    );
}

/**
 * The church as a chart: Head Unit, Core Team, Staff Team (departments and cell groups),
 * The Assembly, with System Admin beside them. A level with nobody in it is left out.
 */
export async function OrgChart({ chart }: { chart: OrgChartData }) {
    const t = await getTranslations("OrgChart");
    const core = coreRow(chart);
    const groups = [
        { name: t("departments"), list: chart.departments },
        { name: t("cellGroups"), list: chart.cellGroups },
    ].filter((g) => g.list.length > 0);
    return (
        <div data-org-chart className="flex flex-col gap-3 lg:flex-row">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
                {chart.headUnit.length > 0 && (
                    <Level name={t("headUnit")} className="bg-surface">
                        <div className="flex flex-wrap gap-3">
                            {chart.headUnit.map((b) => (
                                <Box
                                    key={b.id}
                                    color={FILL[b.color]}
                                    title={b.title}
                                    names={[b.name]}
                                />
                            ))}
                        </div>
                    </Level>
                )}
                {core.length > 0 && (
                    <Level name={t("coreTeam")} className="bg-info-bg">
                        <div className="flex flex-wrap gap-3">
                            {core.map((b) => (
                                <Box
                                    key={b.id}
                                    color={FILL[b.color]}
                                    title={b.title}
                                    names={[b.name]}
                                />
                            ))}
                        </div>
                    </Level>
                )}
                {groups.length > 0 && (
                    <Level name={t("staffTeam")} className="bg-gold-soft">
                        <div className="grid gap-3 xl:grid-cols-2">
                            {groups.map((g) => (
                                <section
                                    key={g.name}
                                    aria-label={g.name}
                                    className="bg-surface rounded-card flex flex-col gap-3 p-3"
                                >
                                    <h3 className="text-heading text-center text-sm font-semibold">
                                        {g.name}
                                    </h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        {g.list.map((x) => (
                                            <Box
                                                key={x.id}
                                                color={FILL[x.color]}
                                                title={x.name}
                                                names={x.leaders.map(
                                                    (l) => l.name,
                                                )}
                                                className="min-w-0"
                                            />
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>
                    </Level>
                )}
                <div className="bg-org-sky rounded-card px-3 py-6 text-center font-semibold text-white">
                    {t("assembly")}
                </div>
            </div>
            <div className="bg-org-alert rounded-card flex flex-col items-center justify-center px-3 py-4 text-center text-white lg:w-36">
                <span className="font-semibold">{t("systemAdmin")}</span>
                <span className="text-sm break-words">
                    ({chart.admins.join(", ")})
                </span>
            </div>
        </div>
    );
}
