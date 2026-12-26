import "server-only";

import { getTranslations } from "next-intl/server";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Named = { name_en: string | null; name_vi: string | null };

/** The colour names of the chart (`--org-*`). */
export type OrgColor =
    "red" | "blue" | "green" | "teal" | "brown" | "pink" | "purple" | "slate";

/** A Core Team member's colour, by when they joined, so reordering keeps it. */
const CORE_COLORS: OrgColor[] = ["blue", "green", "teal", "brown", "pink"];

export type LeaderBox = {
    id: string;
    /** The title of the appointment, else the role. */
    title: string;
    /** The title as typed, "" when the role stands in. */
    ownTitle: string;
    name: string;
    color: OrgColor;
};

export type GroupBox = {
    id: string;
    name: string;
    /** Who leads it (leader team), if anyone. */
    leaders: { id: string; name: string; ownTitle: string }[];
    /** The Core Team appointment looking after it, or "". */
    overseerId: string;
    color: OrgColor;
};

export type OrgChartData = {
    headUnit: LeaderBox[];
    coreLeaders: LeaderBox[];
    core: LeaderBox[];
    departments: GroupBox[];
    cellGroups: GroupBox[];
    admins: string[];
};

export async function loadOrgChart(
    supabase: Supabase,
    locale: string,
): Promise<OrgChartData> {
    const t = await getTranslations("OrgChart");
    const [assignments, groups, admins] = await Promise.all([
        supabase
            .from("leader_assignments")
            .select(
                "id, created_at, title, group_id, person_other, people(full_name), church_roles(name_en, name_vi, chart_level)",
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
        supabase.rpc("org_chart_admins"),
    ]);
    if (assignments.error) throw assignments.error;
    if (groups.error) throw groups.error;
    if (admins.error) throw admins.error;

    const pick = (x: Named) =>
        (locale === "vi" ? x.name_vi || x.name_en : x.name_en || x.name_vi) ??
        "";
    const rows = assignments.data.map((a) => ({
        ...a,
        name: a.people?.full_name ?? a.person_other ?? "",
    }));
    const level = (l: string) =>
        rows.filter((a) => a.church_roles?.chart_level === l);
    const coreRows = level("core_team");
    const colors = new Map<string, OrgColor>();
    for (const a of level("core_leader")) colors.set(a.id, "red");
    // By when they were appointed: a newcomer or a new order changes nobody's colour.
    [...coreRows]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .forEach((a, i) =>
            colors.set(a.id, CORE_COLORS[i % CORE_COLORS.length]),
        );
    const box = (a: (typeof rows)[number], color: OrgColor): LeaderBox => ({
        id: a.id,
        title: a.title || (a.church_roles ? pick(a.church_roles) : ""),
        ownTitle: a.title ?? "",
        name: a.name,
        color: colors.get(a.id) ?? color,
    });
    const groupsOf = (kind: string): GroupBox[] =>
        groups.data
            .filter((g) => g.kind === kind)
            .map((g) => ({
                id: g.id,
                name: pick(g),
                leaders: rows
                    .filter((a) => a.group_id === g.id)
                    .map((a) => ({
                        id: a.id,
                        name: a.name,
                        ownTitle: a.title ?? "",
                    })),
                overseerId: g.overseer_id ?? "",
                color: colors.get(g.overseer_id ?? "") ?? "purple",
            }));
    return {
        headUnit: level("head_unit").map((a) => box(a, "slate")),
        coreLeaders: level("core_leader").map((a) => box(a, "red")),
        core: coreRows.map((a) => box(a, "blue")),
        departments: groupsOf("ministry"),
        cellGroups: groupsOf("small_group"),
        admins: admins.data.length ? admins.data : [t("none")],
    };
}

/** The Core Team row: the leader in the middle, the members on both sides. */
export function coreRow({ core, coreLeaders }: OrgChartData): LeaderBox[] {
    const half = Math.ceil(core.length / 2);
    return [...core.slice(0, half), ...coreLeaders, ...core.slice(half)];
}
