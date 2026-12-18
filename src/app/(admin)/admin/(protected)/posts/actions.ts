"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { checkContentUpload, dropReplacedFile } from "@/lib/content/check";
import { publishAtFrom } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import { postSchema, type PostInput } from "@/lib/validation/content";

export type ContentActionError = "invalid" | "badFile" | "notFound" | "failed";
export type ContentActionResult =
    { ok: true; id: string } | { ok: false; error: ContentActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): ContentActionResult {
    if (["23514", "23503", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a post (id empty) or changes one (content.manage); a new cover is checked first. */
export async function savePost(
    id: string | null,
    input: PostInput,
): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = postSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();

    let before: {
        cover_path: string | null;
        publish_at: string | null;
    } | null = null;
    if (id) {
        const { data } = await supabase
            .from("posts")
            .select("cover_path, publish_at")
            .eq("id", id)
            .maybeSingle();
        if (!data) return { ok: false, error: "notFound" };
        before = data;
    }
    if (
        v.coverPath &&
        v.coverPath !== before?.cover_path &&
        !(await checkContentUpload(supabase, "posts", v.coverPath))
    )
        return { ok: false, error: "badFile" };

    const row = {
        kind: v.kind,
        title_en: v.titleEn || null,
        title_vi: v.titleVi || null,
        body_en: v.bodyEn || null,
        body_vi: v.bodyVi || null,
        cover_path: v.coverPath,
        publish_at: publishAtFrom(v, before?.publish_at ?? null),
    };
    const { data, error } = id
        ? await supabase.from("posts").update(row).eq("id", id).select("id")
        : await supabase.from("posts").insert(row).select("id");
    if (error) return failure(error.code, "Save post");
    if (!data.length) return { ok: false, error: "notFound" };
    await dropReplacedFile(supabase, before?.cover_path ?? null, v.coverPath);
    return { ok: true, id: data[0].id };
}

/** Deletes a post and its cover (content.manage). */
export async function deletePost(id: string): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("posts")
        .delete()
        .eq("id", id)
        .select("cover_path");
    if (error) return failure(error.code, "Delete post");
    if (!data.length) return { ok: false, error: "notFound" };
    await dropReplacedFile(supabase, data[0].cover_path, null);
    return { ok: true, id };
}
