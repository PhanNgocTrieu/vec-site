"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    categoryColumns,
    categorySchema,
    type CategoryInput,
} from "@/lib/validation/plans";

export type CategoryActionError = "invalid" | "notFound" | "inUse" | "failed";
export type CategoryActionResult =
    { ok: true; id: string } | { ok: false; error: CategoryActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): CategoryActionResult {
    if (code === "23514" || code === "22P02")
        return { ok: false, error: "invalid" };
    // A category that plans use (plans.category_id: restrict).
    if (code === "23503") return { ok: false, error: "inUse" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a plan category (plans.manage). */
export async function createCategory(
    input: CategoryInput,
): Promise<CategoryActionResult> {
    await requirePermission("plans.manage");
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_categories")
        .insert(categoryColumns(parsed.data))
        .select("id")
        .single();
    return error
        ? failure(error.code, "Add plan category")
        : { ok: true, id: data.id };
}

/** Changes a plan category's names or place in the list (plans.manage). */
export async function updateCategory(
    id: string,
    input: CategoryInput,
): Promise<CategoryActionResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_categories")
        .update(categoryColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update plan category");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Deletes a plan category no plan uses (plans.manage); one in use is refused. */
export async function deleteCategory(
    id: string,
): Promise<CategoryActionResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_categories")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete plan category");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}
