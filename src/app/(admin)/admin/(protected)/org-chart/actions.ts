"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { sameName } from "@/lib/members/names";
import { createClient } from "@/lib/supabase/server";
import { LEADER_NAME_MAX, LEADER_TITLE_MAX } from "@/lib/validation/leaders";
import { leaderPerson } from "../leaders/person";

export type OrgResult = { ok: true } | { ok: false };

/** Which Core Team appointment looks after a department or cell group (org_chart.manage). */
export async function setOverseer(
    groupId: string,
    overseerId: string,
): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    const input = z
        .object({
            groupId: z.uuid(),
            overseerId: z.union([z.literal(""), z.uuid()]),
        })
        .safeParse({ groupId, overseerId });
    if (!input.success) return { ok: false };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .update({ overseer_id: input.data.overseerId || null })
        .eq("id", input.data.groupId)
        .select("id");
    if (error) console.error("Set overseer failed:", error.code);
    return { ok: !error && data.length > 0 };
}

/** Saves the order of the boxes of one level (org_chart.manage). */
export async function orderBoxes(ids: string[]): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    const input = z.array(z.uuid()).max(50).safeParse(ids);
    if (!input.success) return { ok: false };
    const supabase = await createClient();
    for (const [i, id] of input.data.entries()) {
        const { error } = await supabase
            .from("leader_assignments")
            .update({ chart_order: i + 1 })
            .eq("id", id);
        if (error) {
            console.error("Order org chart failed:", error.code);
            return { ok: false };
        }
    }
    return { ok: true };
}

const LISTS = ["head_unit", "core_team", "department", "cell_group"] as const;
export type OrgList = (typeof LISTS)[number];

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The role an appointment made on the chart gets (church_roles.chart_level). */
async function roleOf(supabase: Supabase, level: OrgList | "core_leader") {
    const { data, error } = await supabase
        .from("church_roles")
        .select("id")
        .eq("chart_level", level)
        .order("sort_order")
        .limit(1)
        .maybeSingle();
    if (error || !data)
        console.error("Chart role not found:", level, error?.code ?? "");
    return data?.id;
}

const orgPersonSchema = z
    .object({
        list: z.enum(LISTS),
        groupId: z.uuid().nullable(),
        name: z.string().trim().min(1).max(LEADER_NAME_MAX),
        title: z.string().trim().max(LEADER_TITLE_MAX),
    })
    .refine(
        (v) =>
            (v.list === "department" || v.list === "cell_group") ===
            (v.groupId !== null),
    );
export type OrgPersonInput = z.input<typeof orgPersonSchema>;

/**
 * Adds a person to a list of the chart, at its end (org_chart.manage). The name is typed: a
 * member from the suggestions, or anyone else.
 */
export async function addOrgPerson(input: OrgPersonInput): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    const parsed = orgPersonSchema.safeParse(input);
    if (!parsed.success) return { ok: false };
    const { list, groupId, name, title } = parsed.data;
    const supabase = await createClient();
    const role = await roleOf(supabase, list);
    if (!role) return { ok: false };
    const last = await supabase
        .from("leader_assignments")
        .select("chart_order")
        .order("chart_order", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (last.error) {
        console.error("Read chart order failed:", last.error.code);
        return { ok: false };
    }
    const { error } = await supabase.from("leader_assignments").insert({
        ...(await leaderPerson(supabase, name)),
        role_id: role,
        group_id: groupId,
        title: title || null,
        chart_order: (last.data?.chart_order ?? 0) + 1,
    });
    if (error) console.error("Add to org chart failed:", error.code);
    return { ok: !error };
}

/** Changes who is in a box, or their title (org_chart.manage). Role and place stay. */
export async function updateOrgPerson(
    id: string,
    input: { name: string; title: string },
): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    const parsed = z
        .object({
            id: z.uuid(),
            name: orgPersonSchema.shape.name,
            title: orgPersonSchema.shape.title,
        })
        .safeParse({ ...input, id });
    if (!parsed.success) return { ok: false };
    const { name, title } = parsed.data;
    const supabase = await createClient();
    const current = await supabase
        .from("leader_assignments")
        .select("person_other, people(full_name)")
        .eq("id", id)
        .maybeSingle();
    if (current.error || !current.data) {
        if (current.error)
            console.error("Read appointment failed:", current.error.code);
        return { ok: false };
    }
    const before =
        current.data.people?.full_name ?? current.data.person_other ?? "";
    const { data, error } = await supabase
        .from("leader_assignments")
        .update({
            // The same name keeps the same member, also when two members share it.
            ...(sameName(before, name)
                ? {}
                : await leaderPerson(supabase, name)),
            title: title || null,
        })
        .eq("id", id)
        .select("id");
    if (error) console.error("Update org chart failed:", error.code);
    return { ok: !error && data.length > 0 };
}

/** Takes a person off the chart; the member record stays (org_chart.manage). */
export async function removeOrgPerson(
    id: string,
): Promise<{ ok: true } | { ok: false; error: "failed" }> {
    await requirePermission("org_chart.manage");
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "failed" };
    const supabase = await createClient();
    const { error } = await supabase
        .from("leader_assignments")
        .delete()
        .eq("id", id);
    if (error) console.error("Remove from org chart failed:", error.code);
    return error ? { ok: false, error: "failed" } : { ok: true };
}

/**
 * Makes someone of the Core Team its leader, or an ordinary member again
 * (org_chart.manage). There is one leader: the one before goes back to the team.
 */
export async function setCoreLeader(
    id: string,
    leader: boolean,
): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    if (!z.uuid().safeParse(id).success) return { ok: false };
    const supabase = await createClient();
    const [leaderRole, memberRole] = await Promise.all([
        roleOf(supabase, "core_leader"),
        roleOf(supabase, "core_team"),
    ]);
    if (!leaderRole || !memberRole) return { ok: false };
    const { data, error } = await supabase
        .from("leader_assignments")
        .update({ role_id: leader ? leaderRole : memberRole })
        .eq("id", id)
        .in("role_id", [leaderRole, memberRole])
        .select("id");
    if (error || !data.length) {
        if (error) console.error("Set Core Team Leader failed:", error.code);
        return { ok: false };
    }
    if (!leader) return { ok: true };
    const others = await supabase
        .from("leader_assignments")
        .update({ role_id: memberRole })
        .eq("role_id", leaderRole)
        .neq("id", id);
    if (others.error)
        console.error("Replace Core Team Leader failed:", others.error.code);
    return { ok: !others.error };
}
