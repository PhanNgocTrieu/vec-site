"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    roleColumns,
    roleSchema,
    type RoleInput,
} from "@/lib/validation/leaders";

export type RoleActionError = "invalid" | "notFound" | "inUse" | "failed";
export type RoleActionResult =
    { ok: true; id: string } | { ok: false; error: RoleActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): RoleActionResult {
    if (code === "23514" || code === "22P02")
        return { ok: false, error: "invalid" };
    // A role someone holds (leader_assignments: restrict).
    if (code === "23503") return { ok: false, error: "inUse" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a role (members.manage). */
export async function createRole(input: RoleInput): Promise<RoleActionResult> {
    await requirePermission("members.manage");
    const parsed = roleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("church_roles")
        .insert(roleColumns(parsed.data))
        .select("id")
        .single();
    return error ? failure(error.code, "Add role") : { ok: true, id: data.id };
}

/** Changes a role's names, description or place in the list (members.manage). */
export async function updateRole(
    id: string,
    input: RoleInput,
): Promise<RoleActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = roleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("church_roles")
        .update(roleColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update role");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Deletes a role nobody holds (members.manage); one in use is refused. */
export async function deleteRole(id: string): Promise<RoleActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("church_roles")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete role");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}
