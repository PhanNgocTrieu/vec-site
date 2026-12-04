"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { titleCode } from "@/lib/titles/code";
import { titleSchema, type TitleInput } from "@/lib/validation/title";

export type TitleActionError = "invalid" | "notFound" | "inUse" | "failed";
export type TitleActionResult =
    { ok: true } | { ok: false; error: TitleActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Maps a database error to what the page shows; logs only the error code. */
function failure(code: string | undefined, context: string): TitleActionResult {
    switch (code) {
        // Deleting a title someone holds (user_titles foreign key, on delete restrict).
        case "23503":
            return { ok: false, error: "inUse" };
        case "P0002":
            return { ok: false, error: "notFound" };
        case "23514":
        case "22023":
            return { ok: false, error: "invalid" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

const columns = (v: z.output<typeof titleSchema>) => ({
    name_en: v.nameEn,
    name_vi: v.nameVi,
    abbreviation_vi: v.abbreviationVi || null,
});

/** Adds a title at the end of the list. Its code is made from the English name. */
export async function createTitle(
    input: TitleInput,
): Promise<TitleActionResult> {
    await requirePermission("titles.manage");
    const parsed = titleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data: existing, error: readError } = await supabase
        .from("titles")
        .select("code, sort_order");
    if (readError) return failure(readError.code, "Read titles");
    const last = Math.max(0, ...existing.map((t) => t.sort_order));

    const { error } = await supabase.from("titles").insert({
        ...columns(parsed.data),
        code: titleCode(
            parsed.data.nameEn,
            existing.map((t) => t.code),
        ),
        sort_order: last + 10,
    });
    return error ? failure(error.code, "Add title") : { ok: true };
}

/** Renames a title (English, Vietnamese, abbreviation). The code never changes. */
export async function updateTitle(
    id: string,
    input: TitleInput,
): Promise<TitleActionResult> {
    await requirePermission("titles.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = titleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("titles")
        .update(columns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update title");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Hides or shows a title. A hidden title stays on the people who hold it, but is not
 * offered when inviting or editing anyone else.
 */
export async function setTitleHidden(
    id: string,
    hidden: boolean,
): Promise<TitleActionResult> {
    await requirePermission("titles.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("titles")
        .update({ is_hidden: hidden })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Hide title");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Moves a title one place up or down (move_title(), one transaction). */
export async function moveTitle(
    id: string,
    direction: "up" | "down",
): Promise<TitleActionResult> {
    await requirePermission("titles.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("move_title", {
        target_title_id: id,
        direction: direction === "up" ? -1 : 1,
    });
    return error ? failure(error.code, "Move title") : { ok: true };
}

/** Deletes a title nobody holds. A held title is refused by the database (hide it instead). */
export async function deleteTitle(id: string): Promise<TitleActionResult> {
    await requirePermission("titles.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("titles")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete title");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}
