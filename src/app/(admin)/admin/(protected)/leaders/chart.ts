import "server-only";

import type { NameOption } from "@/components/admin/NameCombobox";
import type { createClient } from "@/lib/supabase/server";
import type { GroupKind } from "@/lib/validation/group";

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

export type UnitPerson = {
    id: string;
    /** The member record; null: someone outside the member list. */
    personId: string | null;
    name: string;
    roleId: string;
    /** The name of their role. */
    role: string;
    title: string;
    startedOn: string;
    /** Leads the department or cell group they are in. */
    leader: boolean;
};

/** A box of the chart: a position with who holds it. */
export type ChartBox = {
    id: string;
    title: string;
    color: OrgColor;
    people: UnitPerson[];
    /** The people ordered together with these (orderPeople). */
    order: string[];
};

/** The box of a department or cell group, its leaders first. */
export type MinistryBox = ChartBox & {
    kind: GroupKind;
    /** The Core Team appointment looking after it, or "". */
    overseerId: string;
};

/** A row of positions with one of them in the middle, or above the others. */
export type ChartLevel<Box extends ChartBox = ChartBox> = {
    lead?: Box;
    others: Box[];
};

export type Choice = { value: string; label: string };

export type OrgChartData = {
    headUnit: ChartLevel;
    core: ChartLevel;
    ministries: MinistryBox[];
    /** In no box: their role has no block, or their group is no longer in use. */
    other: UnitPerson[];
    /** The Core Team, to choose who looks after a ministry. */
    overseers: NameOption[];
    /** The roles one can be given in each block. */
    positions: Record<"headUnit" | "coreTeam" | GroupKind, Choice[]>;
};

/** A, B, C… for the seats of a position several people hold. */
const seat = (i: number) =>
    i < 26 ? String.fromCharCode(65 + i) : String(i + 1);

/** The org chart with the people in each box. */
export async function loadOrgChart(
    supabase: Supabase,
    locale: string,
): Promise<OrgChartData> {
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
    const rolesAt = (level: string) =>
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
    type Row = (typeof assignments.data)[number];
    const roleName = new Map(roles.data.map((r) => [r.id, pick(r)]));
    const person = (a: Row): UnitPerson => ({
        id: a.id,
        personId: a.person_id,
        name: a.people?.full_name ?? a.person_other ?? "",
        roleId: a.role_id,
        role: roleName.get(a.role_id) ?? "",
        title: a.title ?? "",
        startedOn: a.started_on ?? "",
        leader: a.is_leader,
    });
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

    /** One box per person, lettered when several hold the same position. */
    const seats = (level: string, color: OrgColor): ChartBox[] =>
        rolesAt(level).flatMap((r): ChartBox[] => {
            const own = holders(r.id);
            // A position nobody holds yet is still part of the block.
            if (own.length === 0)
                return [
                    { id: r.id, title: pick(r), color, people: [], order: [] },
                ];
            return own.map((a, i) => ({
                id: a.id,
                title: own.length > 1 ? `${pick(r)} ${seat(i)}` : pick(r),
                color: colors.get(a.id) ?? color,
                people: [person(a)],
                order: ids(own),
            }));
        });
    const [coreLead, ...coreRest] = seats("core_leader", "red");
    // One box per position, whoever and however many hold it.
    const [headLead, ...headRest] = rolesAt("head_unit").map(
        (r, i): ChartBox => ({
            id: r.id,
            title: pick(r),
            color: i === 0 ? "gold" : "slate",
            people: holders(r.id).map(person),
            order: ids(holders(r.id)),
        }),
    );
    const ministries = (kind: GroupKind): MinistryBox[] =>
        groups.data
            .filter((g) => g.kind === kind)
            .map((g) => {
                const people = assignments.data
                    .filter((a) => a.group_id === g.id)
                    .map(person);
                const others = people.filter((p) => !p.leader);
                return {
                    id: g.id,
                    title: pick(g),
                    color: colors.get(g.overseer_id ?? "") ?? "purple",
                    people: [...people.filter((p) => p.leader), ...others],
                    order: ids(others),
                    kind,
                    overseerId: g.overseer_id ?? "",
                };
            });
    const inUse = new Set(groups.data.map((g) => g.id));
    const choices = (...at: string[]): Choice[] =>
        at.flatMap(rolesAt).map((r) => ({ value: r.id, label: pick(r) }));

    return {
        headUnit: { lead: headLead, others: headRest },
        core: {
            lead: coreLead,
            others: [...coreRest, ...seats("core_team", "blue")],
        },
        ministries: [...ministries("ministry"), ...ministries("small_group")],
        other: assignments.data
            .filter(
                (a) =>
                    !["head_unit", "core_leader", "core_team"].includes(
                        levels.get(a.role_id) ?? "",
                    ) && !inUse.has(a.group_id ?? ""),
            )
            .map(person),
        overseers: [...rowsAt("core_leader"), ...rowsAt("core_team")].map(
            (a) => ({
                id: a.id,
                name: person(a).name,
                hint: roleName.get(a.role_id),
            }),
        ),
        positions: {
            headUnit: choices("head_unit"),
            coreTeam: choices("core_team", "core_leader"),
            ministry: choices("department"),
            small_group: choices("cell_group"),
        },
    };
}

/**
 * The boxes of a level in rows of nearly the same length, so that the chart stays aligned
 * however many there are. The lead is in the middle when the others fit evenly on both
 * sides of it, else on its own row above them.
 */
export function chartRows<Box extends ChartBox>(
    { lead, others }: ChartLevel<Box>,
    perRow = 4,
): Box[][] {
    const n = others.length;
    if (lead && n <= perRow && n % 2 === 0)
        return [[...others.slice(0, n / 2), lead, ...others.slice(n / 2)]];
    const count = Math.ceil(n / perRow);
    const rows: Box[][] = [];
    for (let i = 0, from = 0; i < count; i++) {
        const size = Math.ceil((n - from) / (count - i));
        rows.push(others.slice(from, from + size));
        from += size;
    }
    return lead ? [[lead], ...rows] : rows;
}
