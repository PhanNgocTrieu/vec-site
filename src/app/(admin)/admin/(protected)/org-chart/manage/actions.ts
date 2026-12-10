"use server";

import { z } from "zod";
import { can, requirePermission } from "@/lib/auth/permissions";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { ORG_CHART_BLOCKS, type OrgChartBlock } from "@/lib/org-chart/blocks";
import { createClient } from "@/lib/supabase/server";
import {
    blockDescriptionSchema,
    boardRoleSchema,
    boardSchema,
    termDateSchema,
    type BlockDescriptionInput,
    type BoardInput,
    type BoardRoleInput,
} from "@/lib/validation/org-chart";

export type OrgChartActionError =
    | "invalid"
    | "notFound"
    | "cycle"
    | "alreadyHolds"
    | "endBeforeStart"
    | "hasHolders"
    | "selfReport"
    | "forbidden"
    | "failed";
export type OrgChartActionResult =
    { ok: true; id: string } | { ok: false; error: OrgChartActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): OrgChartActionResult {
    if (code === "22023" || code === "22007" || code === "22008")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

const boardColumns = (v: z.output<typeof boardSchema>) => ({
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    sort_order: v.sortOrder,
    include_group_leads: v.includeGroupLeads,
    include_group_deputies: v.includeGroupDeputies,
    include_board_id: v.includeBoardId || null,
});

const roleColumns = (v: z.output<typeof boardRoleSchema>) => ({
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    sort_order: v.sortOrder,
});

/** Adds a board to the org chart (org_chart.manage). */
export async function createBoard(
    input: BoardInput,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    const parsed = boardSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("boards")
        .insert(boardColumns(parsed.data))
        .select("id")
        .single();
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    return error ? failure(error.code, "Add board") : { ok: true, id: data.id };
}

/**
 * Changes a board's names, order and automatic members. The database refuses a board
 * that would include itself, directly or through other boards (23514).
 */
export async function updateBoard(
    id: string,
    input: BoardInput,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = boardSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("boards")
        .update(boardColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error?.code === "23514") return { ok: false, error: "cycle" };
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    if (error) return failure(error.code, "Update board");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Archives a board (it leaves the chart, its records stay) or shows it again. */
export async function setBoardArchived(
    id: string,
    archived: boolean,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("boards")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Archive board");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Adds a role to a board. */
export async function createBoardRole(
    boardId: string,
    input: BoardRoleInput,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(boardId)) return { ok: false, error: "notFound" };
    const parsed = boardRoleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("board_roles")
        .insert({ board_id: boardId, ...roleColumns(parsed.data) })
        .select("id")
        .single();
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    return error ? failure(error.code, "Add role") : { ok: true, id: data.id };
}

/** Renames or reorders a role. */
export async function updateBoardRole(
    id: string,
    input: BoardRoleInput,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = boardRoleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("board_roles")
        .update(roleColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update role");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/**
 * Archives a role (it leaves the chart, its history stays) or uses it again. Only once
 * nobody holds it: otherwise people would vanish from the chart without an end date.
 */
export async function setBoardRoleArchived(
    id: string,
    archived: boolean,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    if (archived) {
        const { count, error } = await supabase
            .from("board_terms")
            .select("id", { count: "exact", head: true })
            .eq("board_role_id", id)
            .is("ended_on", null);
        if (error) return failure(error.code, "Archive role");
        if (count) return { ok: false, error: "hasHolders" };
    }
    const { data, error } = await supabase
        .from("board_roles")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Archive role");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** People matching a name, to give a role. */
export async function findPeople(query: string): Promise<PersonChoice[]> {
    await requirePermission("org_chart.manage");
    return lookupPeople(await createClient(), query);
}

/**
 * Gives a person a role from a start date. A role may have several holders, but one
 * person holds a role once at a time (23505).
 */
export async function addTerm(
    roleId: string,
    personId: string,
    startedOn: string,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(roleId) || !isUuid(personId))
        return { ok: false, error: "notFound" };
    if (!termDateSchema.safeParse(startedOn).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("board_terms")
        .insert({
            board_role_id: roleId,
            person_id: personId,
            started_on: startedOn,
        })
        .select("id")
        .single();
    if (error?.code === "23505") return { ok: false, error: "alreadyHolds" };
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    return error ? failure(error.code, "Add term") : { ok: true, id: data.id };
}

/** Ends a term: the person leaves the current chart and stays in its history. */
export async function endTerm(
    termId: string,
    endedOn: string,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(termId)) return { ok: false, error: "notFound" };
    if (!termDateSchema.safeParse(endedOn).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("board_terms")
        .update({ ended_on: endedOn })
        .eq("id", termId)
        .is("ended_on", null)
        .select("id");
    // board_terms_dates: the end is before the start.
    if (error?.code === "23514") return { ok: false, error: "endBeforeStart" };
    if (error) return failure(error.code, "End term");
    return data.length
        ? { ok: true, id: termId }
        : { ok: false, error: "notFound" };
}

/**
 * Sets who a holder reports to in the org chart (spec v1.2 US6), or nobody (null). The
 * database refuses reporting to oneself (23514).
 */
export async function setTermReportsTo(
    termId: string,
    personId: string | null,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!isUuid(termId) || (personId !== null && !isUuid(personId)))
        return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("board_terms")
        .update({ reports_to_person_id: personId })
        .eq("id", termId)
        .select("id");
    if (error?.code === "23514") return { ok: false, error: "selfReport" };
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    if (error) return failure(error.code, "Set reporting line");
    return data.length
        ? { ok: true, id: termId }
        : { ok: false, error: "notFound" };
}

/**
 * Sets who a ministry or small group reports to (spec v1.2 US6), or nobody (null). Later
 * this also sets which groups a Core Team member may edit (plan D17). Changing a group
 * also needs groups.manage (checked here and by RLS on groups).
 */
export async function setGroupReportsTo(
    groupId: string,
    personId: string | null,
): Promise<OrgChartActionResult> {
    const user = await requirePermission("org_chart.manage");
    if (!can(user, "groups.manage")) return { ok: false, error: "forbidden" };
    if (!isUuid(groupId) || (personId !== null && !isUuid(personId)))
        return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .update({ reports_to_person_id: personId })
        .eq("id", groupId)
        .select("id");
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    if (error) return failure(error.code, "Set group reporting line");
    return data.length
        ? { ok: true, id: groupId }
        : { ok: false, error: "notFound" };
}

/**
 * Saves the job description of one of the six blocks of the org chart (org_chart.manage,
 * spec v1.5 US6, plan D28). An empty text clears it; the audit trigger logs the change.
 */
export async function updateBlockDescription(
    code: OrgChartBlock,
    input: BlockDescriptionInput,
): Promise<OrgChartActionResult> {
    await requirePermission("org_chart.manage");
    if (!ORG_CHART_BLOCKS.includes(code))
        return { ok: false, error: "notFound" };
    const parsed = blockDescriptionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("org_chart_blocks")
        .update({
            description_en: parsed.data.descriptionEn || null,
            description_vi: parsed.data.descriptionVi || null,
        })
        .eq("code", code)
        .select("code");
    if (error) return failure(error.code, "Update block description");
    return data.length
        ? { ok: true, id: code }
        : { ok: false, error: "notFound" };
}
