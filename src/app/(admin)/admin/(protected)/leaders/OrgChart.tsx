import { Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
    chartRows,
    type ChartBox,
    type ChartLevel,
    type MinistryBox,
    type OrgChartData,
    type OrgColor,
    type UnitPerson,
} from "./chart";
import { OverseerDialog } from "./OverseerDialog";
import { PersonDialog } from "./PersonDialog";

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

/**
 * Rows of boxes of one width, each row centred, its boxes equally high. On narrow screens:
 * two in a row whatever the rows, the lead first.
 */
function Rows<Box extends ChartBox>({
    level,
    children,
}: {
    level: ChartLevel<Box>;
    children: (box: Box) => React.ReactNode;
}) {
    const rows = chartRows(level);
    const most = Math.max(...rows.map((r) => r.length));
    return (
        <div
            className="flex flex-wrap justify-center gap-3 xl:flex-col xl:flex-nowrap"
            style={
                {
                    "--box": `calc((100% - ${(most - 1) * 0.75}rem) / ${most})`,
                } as CSSProperties
            }
        >
            {rows.map((row) => (
                <div
                    key={row[0].id}
                    data-org-row
                    className="contents justify-center gap-3 xl:flex"
                >
                    {row.map((b) => (
                        <div
                            key={b.id}
                            role="group"
                            aria-label={b.title}
                            data-org-box
                            data-color={b.color}
                            className={cn(
                                "border-line bg-surface flex w-[calc(50%-0.375rem)] flex-col overflow-hidden rounded-lg border text-center text-sm xl:w-(--box) xl:max-w-64",
                                b === level.lead &&
                                    "max-xl:order-first max-xl:w-full",
                            )}
                        >
                            {children(b)}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}

/** A block of the chart: its name, "+" at the right, and its boxes or why there are none. */
function Block({
    name,
    add,
    empty,
    className,
    children,
}: {
    name: string;
    add?: React.ReactNode;
    /** Shown instead of the boxes when there are none. */
    empty: string | null;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section
            aria-label={name}
            data-org-block
            className={cn(
                "border-line rounded-card flex flex-col gap-3 border p-3 md:p-4",
                className,
            )}
        >
            <div className="grid grid-cols-[2rem_1fr_2rem] items-center">
                <h3 className="text-heading col-start-2 text-center font-semibold">
                    {name}
                </h3>
                {add}
            </div>
            {empty ? (
                <p className="text-ink-muted py-2 text-center text-sm">
                    {empty}
                </p>
            ) : (
                children
            )}
        </section>
    );
}

/**
 * The church as a chart: Head Unit, Core Team, Staff Team (every department and cell
 * group in use), The Assembly, with System Admin beside them; under each position, who
 * holds it (decision 87). Every block shows, also with nobody in it. Whoever may change
 * the leader team adds with "+" and edits by pressing a name; the others open the
 * member's record.
 */
export async function OrgChart({
    chart,
    members,
    canManage,
    canArrange,
}: {
    chart: OrgChartData;
    /** Member names, suggested while typing. */
    members: string[];
    /** Add, change, remove people (members.manage). */
    canManage: boolean;
    /** Order people and set who oversees a ministry (org_chart.manage). */
    canArrange: boolean;
}) {
    const t = await getTranslations("OrgChart");
    const tg = await getTranslations("Groups");
    const { positions } = chart;

    const person = (
        p: UnitPerson,
        block: string,
        roles: OrgChartData["overseers"],
        order: string[],
        groupId: string | null,
    ) => (
        <li
            key={p.id}
            data-org-person
            data-leader={p.leader || undefined}
            className="py-0.5"
        >
            {canManage ? (
                <PersonDialog
                    unit={block}
                    groupId={groupId}
                    members={members}
                    // A role from another block stays choosable.
                    positions={
                        roles.some((r) => r.value === p.roleId)
                            ? roles
                            : [{ value: p.roleId, label: p.role }, ...roles]
                    }
                    person={p}
                    order={canArrange ? order : []}
                />
            ) : p.personId ? (
                <Link
                    href={`/admin/people/${p.personId}`}
                    className="text-heading font-medium break-words underline-offset-4 hover:underline"
                >
                    {p.name}
                </Link>
            ) : (
                <span className="text-heading font-medium break-words">
                    {p.name}
                </span>
            )}
            {p.leader && (
                <Star
                    role="img"
                    aria-label={t("leader")}
                    className="fill-gold text-gold-text ml-1 inline size-3.5 align-[-0.125em]"
                />
            )}
            {p.title && (
                <span className="text-ink-muted block text-xs break-words">
                    {p.title}
                </span>
            )}
        </li>
    );
    const box = (
        b: ChartBox,
        block: string,
        roles: OrgChartData["overseers"],
        groupId: string | null,
        head?: React.ReactNode,
        foot?: React.ReactNode,
    ) => (
        <>
            <div
                className={cn(
                    "flex min-h-12 flex-col items-center justify-center px-2 py-2 font-semibold break-words text-white",
                    FILL[b.color],
                )}
            >
                {head ?? <span className="max-w-full">{b.title}</span>}
            </div>
            <ul className="flex flex-1 flex-col gap-0.5 p-1.5">
                {b.people.map((p) => person(p, block, roles, b.order, groupId))}
                {b.people.length === 0 && (
                    <li className="text-ink-muted px-1 py-1">{t("empty")}</li>
                )}
            </ul>
            {foot}
        </>
    );
    const adder = (
        unit: string,
        roles: OrgChartData["overseers"],
        groupId: string | null = null,
    ) => (
        <PersonDialog
            unit={unit}
            groupId={groupId}
            members={members}
            positions={roles}
        />
    );
    const ministry = (g: MinistryBox) => {
        const overseer = chart.overseers.find((o) => o.value === g.overseerId);
        return box(
            g,
            g.title,
            positions[g.kind],
            g.id,
            <>
                <Link
                    href={`/admin/groups/${g.id}`}
                    className="max-w-full underline-offset-4 hover:underline"
                >
                    {g.title}
                </Link>
                <span className="text-xs font-normal">
                    {tg(`kind.${g.kind}`)}
                </span>
            </>,
            <>
                {overseer && (
                    <p className="text-ink-muted px-2 pb-1.5 text-xs break-words">
                        {t("overseer")}: {overseer.label}
                    </p>
                )}
                {(canManage || canArrange) && (
                    <div className="border-line flex justify-center gap-1 border-t p-1">
                        {canManage && adder(g.title, positions[g.kind], g.id)}
                        {canArrange && (
                            <OverseerDialog
                                groupId={g.id}
                                name={g.title}
                                value={g.overseerId}
                                overseers={chart.overseers}
                            />
                        )}
                    </div>
                )}
            </>,
        );
    };
    const none = ({ lead, others }: ChartLevel) => !lead && others.length === 0;

    return (
        <div className="flex flex-col gap-4">
            <div data-org-chart className="flex flex-col gap-3 lg:flex-row">
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <Block
                        name={t("headUnit")}
                        className="bg-surface"
                        add={
                            canManage &&
                            adder(t("headUnit"), positions.headUnit)
                        }
                        empty={none(chart.headUnit) ? t("noPositions") : null}
                    >
                        <Rows level={chart.headUnit}>
                            {(b) =>
                                box(b, t("headUnit"), positions.headUnit, null)
                            }
                        </Rows>
                    </Block>
                    <Block
                        name={t("coreTeam")}
                        className="bg-info-bg"
                        add={
                            canManage &&
                            adder(t("coreTeam"), positions.coreTeam)
                        }
                        empty={none(chart.core) ? t("noPositions") : null}
                    >
                        <Rows level={chart.core}>
                            {(b) =>
                                box(b, t("coreTeam"), positions.coreTeam, null)
                            }
                        </Rows>
                    </Block>
                    <Block
                        name={t("staffTeam")}
                        className="bg-gold-soft"
                        empty={
                            chart.ministries.length === 0
                                ? t("noMinistries")
                                : null
                        }
                    >
                        <Rows level={{ others: chart.ministries }}>
                            {ministry}
                        </Rows>
                    </Block>
                    <div className="bg-org-sky rounded-card px-3 py-6 text-center font-semibold text-white">
                        {t("assembly")}
                    </div>
                </div>
                <div className="bg-org-alert rounded-card flex items-center justify-center px-3 py-4 text-center font-semibold text-white lg:w-28">
                    {t("systemAdmin")}
                </div>
            </div>
            {chart.other.length > 0 && (
                <section
                    aria-label={t("other")}
                    className="border-line bg-surface rounded-card flex flex-col gap-2 border p-4"
                >
                    <h3 className="text-heading font-semibold">{t("other")}</h3>
                    <p className="text-ink-muted text-sm">{t("otherHint")}</p>
                    <ul className="flex flex-col gap-1 text-sm">
                        {chart.other.map((p) => (
                            <li key={p.id} data-org-person>
                                {canManage ? (
                                    <Link
                                        href={`/admin/leaders/${p.id}`}
                                        className="text-heading font-medium underline underline-offset-4"
                                    >
                                        {p.name}
                                    </Link>
                                ) : (
                                    <span className="font-medium">
                                        {p.name}
                                    </span>
                                )}
                                <span className="text-ink-muted">
                                    {" · "}
                                    {[p.role, p.title]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
