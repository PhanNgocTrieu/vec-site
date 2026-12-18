"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { checkContentUpload, dropReplacedFile } from "@/lib/content/check";
import { publishAtFrom } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import {
    bookSchema,
    sermonSchema,
    type BookInput,
    type SermonInput,
} from "@/lib/validation/content";
import type { ContentActionResult } from "../posts/actions";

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

/** Adds a sermon (id null) or changes one (content.manage). */
export async function saveSermon(
    id: string | null,
    input: SermonInput,
): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = sermonSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();

    let before: string | null = null;
    if (id) {
        const { data } = await supabase
            .from("sermons")
            .select("publish_at")
            .eq("id", id)
            .maybeSingle();
        if (!data) return { ok: false, error: "notFound" };
        before = data.publish_at;
    }
    const row = {
        title_en: v.titleEn || null,
        title_vi: v.titleVi || null,
        preacher: v.preacher || null,
        preached_on: v.preachedOn || null,
        video_url: v.videoUrl || null,
        audio_url: v.audioUrl || null,
        summary_en: v.summaryEn || null,
        summary_vi: v.summaryVi || null,
        publish_at: publishAtFrom(v, before),
    };
    const { data, error } = id
        ? await supabase.from("sermons").update(row).eq("id", id).select("id")
        : await supabase.from("sermons").insert(row).select("id");
    if (error) return failure(error.code, "Save sermon");
    if (!data.length) return { ok: false, error: "notFound" };
    return { ok: true, id: data[0].id };
}

/** Deletes a sermon (content.manage). */
export async function deleteSermon(id: string): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("sermons")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete sermon");
    if (!data.length) return { ok: false, error: "notFound" };
    return { ok: true, id };
}

/** Adds a book (id null) or changes one (content.manage); a new PDF is checked first. */
export async function saveBook(
    id: string | null,
    input: BookInput,
): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = bookSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();

    let before: { file_path: string | null; publish_at: string | null } | null =
        null;
    if (id) {
        const { data } = await supabase
            .from("books")
            .select("file_path, publish_at")
            .eq("id", id)
            .maybeSingle();
        if (!data) return { ok: false, error: "notFound" };
        before = data;
    }
    if (
        v.filePath &&
        v.filePath !== before?.file_path &&
        !(await checkContentUpload(supabase, "books", v.filePath))
    )
        return { ok: false, error: "badFile" };

    const row = {
        title: v.title,
        author: v.author || null,
        description_en: v.descriptionEn || null,
        description_vi: v.descriptionVi || null,
        link_url: v.linkUrl || null,
        file_path: v.filePath,
        file_name: v.filePath ? v.fileName || null : null,
        publish_at: publishAtFrom(v, before?.publish_at ?? null),
    };
    const { data, error } = id
        ? await supabase.from("books").update(row).eq("id", id).select("id")
        : await supabase.from("books").insert(row).select("id");
    if (error) return failure(error.code, "Save book");
    if (!data.length) return { ok: false, error: "notFound" };
    await dropReplacedFile(supabase, before?.file_path ?? null, v.filePath);
    return { ok: true, id: data[0].id };
}

/** Deletes a book and its PDF (content.manage). */
export async function deleteBook(id: string): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("books")
        .delete()
        .eq("id", id)
        .select("file_path");
    if (error) return failure(error.code, "Delete book");
    if (!data.length) return { ok: false, error: "notFound" };
    await dropReplacedFile(supabase, data[0].file_path, null);
    return { ok: true, id };
}
