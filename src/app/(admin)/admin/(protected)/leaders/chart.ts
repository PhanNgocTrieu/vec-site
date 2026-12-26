import "server-only";

import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Named = { name_en: string | null; name_vi: string | null };

/** The colour names of the chart (`--org-*`). */
export type OrgColor =
    | "gold"
    | "red"
    | "blue"
    | "green"
    | "teal"
    | "brown"
    | "pink"
    | "purple"
    | "slate";

/** A Core Team member's colour, by when they joined, so reordering keeps it. */
const CORE_COLORS: OrgColor[] = ["blue", "green", "teal", "brown", "pink"];

/** A box of the chart: a position, a department or a cell group. Never a person's name. */
export type ChartBox = { id: string; title: string; color: OrgColor };

/** A row of positions with one of them in the middle, or above the others. */
export type ChartLevel = { lead?: ChartBox; others: ChartBox[] };

export type OrgChartData = {
    headUnit: ChartLevel;
    core: ChartLevel;
    departments: ChartBox[];
    cellGroups: ChartBox[];
};

/** Where a list of people belongs; "other": no block, or a group no longer in use. */
export type UnitKind =
    "head_unit" | "core_team" | "department" | "cell_group" | "other";

export type UnitPerson = {
    id: string;
    /** The member record; null: someone outside the member list. */
    personId: string | null;
    name: string;
    roleId: string;
    /** Their position, as on the chart ("Core Team A"). */
    position: string;
    title: string;
    startedOn: string;
    /** Leads this unit: the Core Team Leader, or a leader of the group. */
    leader: boolean;
};

export type UnitGroup = {
    id: string;
    name: string;
    /** The Core Team appointment looking after it, or "". */
    overseerId: string;
    people: UnitPerson[];
};

export type Choice = { value: string; label: string };

export type LeaderTeam = {
    chart: OrgChartData;
    headUnit: UnitPerson[];
    /** Who leads the team, or a group, comes first. */
    coreTeam: UnitPerson[];
    departments: UnitGroup[];
    cellGroups: UnitGroup[];
    other: UnitPerson[];
    /** The roles one can be given in each kind of list. */
    positions: Record<UnitKind, Choice[]>;
};

/** A, B, C… for the seats of a position several people hold. */
const seat = (i: number) =>
    i < 26 ? String.fromCharCode(65 + i) : String(i + 1);

/** The chart and, under it, the people of each unit, from one read of the leader team. */
export async function loadLeaderTeam(
    supabase: Supabase,
    locale: string,
): Promise<LeaderTeam> {
    const [assignments, groups, roles] = await Promise.all([
        supabase
            .from("leader_assignments")
            .select(
                "id, created_at, role_id, person_id, person_other, title, group_id, is_leader, started_on, people(full_name)",
            )
            .order("chart_order")
            .order("created_at")
            .order("id"),
        supabase
            .from("groups")
            .select("id, kind, name_en, name_vi, overseer_id, created_at")
            .is("archived_at", null)
            .order("created_at")
            .order("name_en"),
        supabase
            .from("church_roles")
            .select("id, name_en, name_vi, chart_level")
            .order("sort_order")
            .order("name_en"),
    ]);
    if (assignments.error) throw assignments.error;
    if (groups.error) throw groups.error;
    if (roles.error) throw roles.error;

    const pick = (x: Named) =>
        (locale === "vi" ? x.name_vi || x.name_en : x.name_en || x.name_vi) ??
        "";
    const rolesAt = (level: string | null) =>
        roles.data.filter((r) => r.chart_level === level);
    const levels = new Map(roles.data.map((r) => [r.id, r.chart_level]));
    const holders = (roleId: string) =>
        assignments.data.filter((a) => a.role_id === roleId);
    const rowsAt = (level: string) =>
        assignments.data.filter((a) => levels.get(a.role_id) === level);

    // Core Team: one box per person, lettered when several hold the same position.
    const colors = new Map<string, OrgColor>();
    // By when they were appointed: a newcomer or a new order changes nobody's colour.
    [...rowsAt("core_team")]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .forEach((a, i) =>
            colors.set(a.id, CORE_COLORS[i % CORE_COLORS.length]),
        );
    for (const a of rowsAt("core_leader")) colors.set(a.id, "red");
    const position = new Map<string, string>();
    for (const r of roles.data) {
        const own = holders(r.id);
        const lettered = r.chart_level === "core_team" && own.length > 1;
        own.forEach((a, i) =>
            position.set(a.id, lettered ? `${pick(r)} ${seat(i)}` : pick(r)),
        );
    }
    const seats = (level: string, color: OrgColor): ChartBox[] => [
        ...rowsAt(level).map((a) => ({
            id: a.id,
            title: position.get(a.id) ?? "",
            color: colors.get(a.id) ?? color,
        })),
        // A position nobody holds yet is still part of the block.
        ...rolesAt(level)
            .filter((r) => holders(r.id).length === 0)
            .map((r) => ({ id: r.id, title: pick(r), color })),
    ];
    const [coreLead, ...coreRest] = seats("core_leader", "red");
    const [headLead, ...headRest] = rolesAt("head_unit").map(
        (r, i): ChartBox => ({
            id: r.id,
            title: pick(r),
            color: i === 0 ? "gold" : "slate",
        }),
    );
    const groupBoxes = (kind: string): ChartBox[] =>
        groups.data
            .filter((g) => g.kind === kind)
            .map((g) => ({
                id: g.id,
                title: pick(g),
                color: colors.get(g.overseer_id ?? "") ?? "purple",
            }));

    // The lists: each person once, in the unit their role or group puts them.
    const inUse = new Set(groups.data.map((g) => g.id));
    type Row = (typeof assignments.data)[number];
    const unit = (rows: Row[], leads: (a: Row) => boolean): UnitPerson[] => {
        const people = rows.map((a) => person(a, leads(a)));
        return [
            ...people.filter((p) => p.leader),
            ...people.filter((p) => !p.leader),
        ];
    };
    const person = (a: Row, leader: boolean): UnitPerson => ({
        id: a.id,
        personId: a.person_id,
        name: a.people?.full_name ?? a.person_other ?? "",
        roleId: a.role_id,
        position: position.get(a.id) ?? "",
        title: a.title ?? "",
        startedOn: a.started_on ?? "",
        leader,
    });
    const groupUnits = (kind: string): UnitGroup[] =>
        groups.data
            .filter((g) => g.kind === kind)
            .map((g) => ({
                id: g.id,
                name: pick(g),
                overseerId: g.overseer_id ?? "",
                people: unit(
                    assignments.data.filter((a) => a.group_id === g.id),
                    (a) => a.is_leader,
                ),
            }));
    const choices = (...at: (string | null)[]): Choice[] =>
        at.flatMap(rolesAt).map((r) => ({ value: r.id, label: pick(r) }));

    return {
        chart: {
            headUnit: { lead: headLead, others: headRest },
            core: {
                lead: coreLead,
                others: [...coreRest, ...seats("core_team", "blue")],
            },
            departments: groupBoxes("ministry"),
            cellGroups: groupBoxes("small_group"),
        },
        headUnit: rowsAt("head_unit").map((a) => person(a, false)),
        coreTeam: unit(
            [...rowsAt("core_leader"), ...rowsAt("core_team")],
            (a) => levels.get(a.role_id) === "core_leader",
        ),

        departments: groupUnits("ministry"),
        cellGroups: groupUnits("small_group"),
        other: assignments.data
            .filter(
                (a) =>
                    !["head_unit", "core_leader", "core_team"].includes(
                        levels.get(a.role_id) ?? "",
                    ) && !inUse.has(a.group_id ?? ""),
            )
            .map((a) => person(a, false)),
        positions: {
            head_unit: choices("head_unit"),
            core_team: choices("core_team", "core_leader"),
            department: choices("department"),
            cell_group: choices("cell_group"),
            other: choices(null),
        },
    };
}

/**
 * The boxes of a level in rows of nearly the same length, so that the chart stays aligned
 * however many there are. The lead is in the middle when the others fit evenly on both
 * sides of it, else on its own row above them.
 */
export function chartRows(
    { lead, others }: ChartLevel,
    perRow = 4,
): ChartBox[][] {
    const n = others.length;
    if (lead && n <= perRow && n % 2 === 0)
        return [[...others.slice(0, n / 2), lead, ...others.slice(n / 2)]];
    const count = Math.ceil(n / perRow);
    const rows: ChartBox[][] = [];
    for (let i = 0, from = 0; i < count; i++) {
        const size = Math.ceil((n - from) / (count - i));
        rows.push(others.slice(from, from + size));
        from += size;
    }
    return lead ? [[lead], ...rows] : rows;
}

/** Boxes in a row of the Staff Team cards: more once there are many. */
export const staffPerRow = (chart: OrgChartData) =>
    Math.max(chart.departments.length, chart.cellGroups.length) > 8 ? 3 : 2;
