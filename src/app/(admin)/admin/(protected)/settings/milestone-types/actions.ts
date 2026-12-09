"use server";

import { requirePermission } from "@/lib/auth/permissions";
import { codeFromName } from "@/lib/code";
import { createClient } from "@/lib/supabase/server";
import {
    milestoneTypeSchema,
    type MilestoneTypeInput,
} from "@/lib/validation/milestone";

export type MilestoneTypeActionResult =
    { ok: true } | { ok: false; error: "invalid" | "notFound" | "failed" };

const CODE = /^[a-z][a-z_]*$/;

function failure(
    code: string | undefined,
    context: string,
): MilestoneTypeActionResult {
    if (code === "23514" || code === "23505")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a milestone type at the end of the list (milestone_types.manage, plan D23). */
export async function createMilestoneType(
    input: MilestoneTypeInput,
): Promise<MilestoneTypeActionResult> {
    await requirePermission("milestone_types.manage");
    const parsed = milestoneTypeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data: existing, error: readError } = await supabase
        .from("milestone_types")
        .select("code, sort_order");
    if (readError) return failure(readError.code, "Read milestone types");
    const last = Math.max(0, ...existing.map((m) => m.sort_order));

    const { error } = await supabase.from("milestone_types").insert({
        code: codeFromName(
            parsed.data.nameEn,
            existing.map((m) => m.code),
            "milestone",
        ),
        name_en: parsed.data.nameEn,
        name_vi: parsed.data.nameVi,
        sort_order: last + 10,
    });
    return error ? failure(error.code, "Add milestone type") : { ok: true };
}

/** Renames a milestone type. Its code never changes. */
export async function renameMilestoneType(
    code: string,
    input: MilestoneTypeInput,
): Promise<MilestoneTypeActionResult> {
    await requirePermission("milestone_types.manage");
    if (!CODE.test(code)) return { ok: false, error: "notFound" };
    const parsed = milestoneTypeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("milestone_types")
        .update({ name_en: parsed.data.nameEn, name_vi: parsed.data.nameVi })
        .eq("code", code)
        .select("code");
    if (error) return failure(error.code, "Rename milestone type");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Archives a type (no longer offered for new milestones; milestones that have it keep
 * it) or brings it back. Types are never deleted.
 */
export async function setMilestoneTypeArchived(
    code: string,
    archived: boolean,
): Promise<MilestoneTypeActionResult> {
    await requirePermission("milestone_types.manage");
    if (!CODE.test(code)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("milestone_types")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("code", code)
        .select("code");
    if (error) return failure(error.code, "Archive milestone type");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}
