"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { sameName } from "@/lib/members/names";
import { createClient } from "@/lib/supabase/server";
import {
    leaderColumns,
    leaderSchema,
    unitPersonColumns,
    unitPersonSchema,
    type LeaderInput,
    type UnitPersonInput,
} from "@/lib/validation/leaders";
import { leaderPerson } from "./person";

export type LeaderActionError = "invalid" | "notFound" | "failed";
export type LeaderActionResult =
    { ok: true; id: string } | { ok: false; error: LeaderActionError };
export type OrgResult = { ok: true } | { ok: false };

type Supabase = Awaited<ReturnType<typeof createClient>>;

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): LeaderActionResult {
    // Unknown role, person or group; too long; bad date.
    if (["23503", "23514", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** The roles of the Core Team Leader and of its members (church_roles.chart_level). */
async function coreRoles(supabase: Supabase) {
    const { data, error } = await supabase
        .from("church_roles")
        .select("id, chart_level")
        .in("chart_level", ["core_leader", "core_team"])
        .order("sort_order");
    if (error) console.error("Read Core Team roles failed:", error.code);
    const at = (level: string) =>
        data?.find((r) => r.chart_level === level)?.id;
    return { leader: at("core_leader"), member: at("core_team") };
}

/** There is one Core Team Leader: the one before goes back to the team. */
async function keepOneLeader(
    supabase: Supabase,
    id: string,
    roleId: string,
): Promise<boolean> {
    const roles = await coreRoles(supabase);
    if (roleId !== roles.leader) return true;
    if (!roles.member) return false;
    const { error } = await supabase
        .from("leader_assignments")
        .update({ role_id: roles.member })
        .eq("role_id", roles.leader)
        .neq("id", id);
    if (error) console.error("Replace Core Team Leader failed:", error.code);
    return !error;
}

/**
 * Adds a person to a unit, at the end of its list (members.manage). `groupId`: the
 * department or cell group; null for Head Unit, Core Team and the others. The name is
 * typed: a member from the suggestions, or anyone else.
 */
export async function addUnitPerson(
    groupId: string | null,
    input: UnitPersonInput,
): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    const parsed = unitPersonSchema.safeParse(input);
    if (!parsed.success || (groupId !== null && !isUuid(groupId)))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .insert({
            ...(await leaderPerson(supabase, parsed.data.person)),
            ...unitPersonColumns(parsed.data),
            group_id: groupId,
        })
        .select("id")
        .single();
    if (error) return failure(error.code, "Add leader");
    return (await keepOneLeader(supabase, data.id, parsed.data.roleId))
        ? { ok: true, id: data.id }
        : { ok: false, error: "failed" };
}

/** Changes a person of a unit (members.manage); they stay in it, at the same place. */
export async function updateUnitPerson(
    id: string,
    input: UnitPersonInput,
): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = unitPersonSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const current = await supabase
        .from("leader_assignments")
        .select("person_other, people(full_name)")
        .eq("id", id)
        .maybeSingle();
    if (current.error) return failure(current.error.code, "Read appointment");
    if (!current.data) return { ok: false, error: "notFound" };
    const before =
        current.data.people?.full_name ?? current.data.person_other ?? "";
    const { data, error } = await supabase
        .from("leader_assignments")
        .update({
            // The same name keeps the same member, also when two members share it.
            ...(sameName(before, parsed.data.person)
                ? {}
                : await leaderPerson(supabase, parsed.data.person)),
            ...unitPersonColumns(parsed.data),
        })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update leader");
    if (!data.length) return { ok: false, error: "notFound" };
    return (await keepOneLeader(supabase, id, parsed.data.roleId))
        ? { ok: true, id }
        : { ok: false, error: "failed" };
}

/**
 * Changes a whole appointment on its own page: also the role of another unit, or another
 * department or cell group (members.manage).
 */
export async function updateLeader(
    id: string,
    input: LeaderInput,
): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = leaderSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .update({
            ...(await leaderPerson(supabase, parsed.data.person)),
            ...leaderColumns(parsed.data),
        })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update leader");
    if (!data.length) return { ok: false, error: "notFound" };
    return (await keepOneLeader(supabase, id, parsed.data.roleId))
        ? { ok: true, id }
        : { ok: false, error: "failed" };
}

/** Takes someone off the leader team (the member record stays). */
export async function removeLeader(id: string): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Remove leader");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Makes someone of the Core Team its leader, or a member again (members.manage). */
export async function setCoreLeader(
    id: string,
    leader: boolean,
): Promise<OrgResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false };
    const supabase = await createClient();
    const roles = await coreRoles(supabase);
    if (!roles.leader || !roles.member) return { ok: false };
    const role = leader ? roles.leader : roles.member;
    const { data, error } = await supabase
        .from("leader_assignments")
        .update({ role_id: role })
        .eq("id", id)
        .select("id");
    if (error || !data.length) {
        if (error) console.error("Set Core Team Leader failed:", error.code);
        return { ok: false };
    }
    return { ok: await keepOneLeader(supabase, id, role) };
}

/**
 * Marks someone as a leader of their department or cell group, or not any more
 * (members.manage). A group may have several.
 */
export async function setGroupLeader(
    id: string,
    leader: boolean,
): Promise<OrgResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .update({ is_leader: leader })
        .eq("id", id)
        .select("id");
    if (error) console.error("Set group leader failed:", error.code);
    return { ok: !error && data.length > 0 };
}

/** Which Core Team appointment looks after a department or cell group (org_chart.manage). */
export async function setOverseer(
    groupId: string,
    overseerId: string,
): Promise<OrgResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(groupId) || (overseerId !== "" && !isUuid(overseerId)))
        return { ok: false };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .update({ overseer_id: overseerId || null })
        .eq("id", groupId)
        .select("id");
    if (error) console.error("Set overseer failed:", error.code);
    return { ok: !error && data.length > 0 };
}

/** Saves the order of the people of one unit (org_chart.manage). */
export async function orderPeople(ids: string[]): Promise<OrgResult> {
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
            console.error("Order leader team failed:", error.code);
            return { ok: false };
        }
    }
    return { ok: true };
}
