"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    milestoneSchema,
    type MilestoneInput,
} from "@/lib/validation/milestone";

export type MilestoneActionError =
    "invalid" | "archivedType" | "notFound" | "failed";
export type MilestoneActionResult =
    { ok: true } | { ok: false; error: MilestoneActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): MilestoneActionResult {
    switch (code) {
        case "23514":
        case "23503":
        case "22007":
        case "22008":
            return { ok: false, error: "invalid" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

type Client = Awaited<ReturnType<typeof createClient>>;

/** New milestones only take types in use; an archived type stays on old milestones. */
async function typeIsActive(supabase: Client, code: string) {
    const { data } = await supabase
        .from("milestone_types")
        .select("code")
        .eq("code", code)
        .is("archived_at", null)
        .maybeSingle();
    return data !== null;
}

/** Adds a milestone to a person (milestones.manage, 004 US4 v1.5). */
export async function addMilestone(
    personId: string,
    input: MilestoneInput,
): Promise<MilestoneActionResult> {
    await requirePermission("milestones.manage");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    const parsed = milestoneSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;

    const supabase = await createClient();
    if (!(await typeIsActive(supabase, v.typeCode)))
        return { ok: false, error: "archivedType" };
    const { error } = await supabase.from("milestones").insert({
        person_id: personId,
        type_code: v.typeCode,
        occurred_on: v.occurredOn,
        precision: v.precision,
        note: v.note || null,
    });
    if (error) return failure(error.code, "Add milestone");
    return { ok: true };
}

/**
 * Changes a milestone's date or note (milestones.manage). Its type may only change to a type
 * in use; keeping an archived type is allowed.
 */
export async function updateMilestone(
    milestoneId: string,
    input: MilestoneInput,
): Promise<MilestoneActionResult> {
    await requirePermission("milestones.manage");
    if (!isUuid(milestoneId)) return { ok: false, error: "notFound" };
    const parsed = milestoneSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;

    const supabase = await createClient();
    const { data: current, error: readError } = await supabase
        .from("milestones")
        .select("type_code")
        .eq("id", milestoneId)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read milestone");
    if (!current) return { ok: false, error: "notFound" };
    if (
        v.typeCode !== current.type_code &&
        !(await typeIsActive(supabase, v.typeCode))
    )
        return { ok: false, error: "archivedType" };

    const { data, error } = await supabase
        .from("milestones")
        .update({
            type_code: v.typeCode,
            occurred_on: v.occurredOn,
            precision: v.precision,
            note: v.note || null,
        })
        .eq("id", milestoneId)
        .select("id");
    if (error) return failure(error.code, "Update milestone");
    if (!data.length) return { ok: false, error: "notFound" };
    return { ok: true };
}

/** Removes a milestone entered by mistake (milestones.manage). The audit log keeps it. */
export async function deleteMilestone(
    milestoneId: string,
): Promise<MilestoneActionResult> {
    await requirePermission("milestones.manage");
    if (!isUuid(milestoneId)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("milestones")
        .delete()
        .eq("id", milestoneId)
        .select("id");
    if (error) return failure(error.code, "Delete milestone");
    if (!data.length) return { ok: false, error: "notFound" };
    return { ok: true };
}
