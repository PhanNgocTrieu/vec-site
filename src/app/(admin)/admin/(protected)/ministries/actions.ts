"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { checkContentUpload, dropReplacedFile } from "@/lib/content/check";
import { publishAtFrom } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import { ministrySchema, type MinistryInput } from "@/lib/validation/content";
import type { ContentActionResult } from "../posts/actions";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): ContentActionResult {
    if (["23514", "23503", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a ministry (id null) or changes one (content.manage). */
export async function saveMinistry(
    id: string | null,
    input: MinistryInput,
): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = ministrySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();

    let before: {
        image_path: string | null;
        publish_at: string | null;
    } | null = null;
    if (id) {
        const { data } = await supabase
            .from("ministries")
            .select("image_path, publish_at")
            .eq("id", id)
            .maybeSingle();
        if (!data) return { ok: false, error: "notFound" };
        before = data;
    }
    if (
        v.imagePath &&
        v.imagePath !== before?.image_path &&
        !(await checkContentUpload(supabase, "ministries", v.imagePath))
    )
        return { ok: false, error: "badFile" };

    const row = {
        name_en: v.nameEn || null,
        name_vi: v.nameVi || null,
        description_en: v.descriptionEn || null,
        description_vi: v.descriptionVi || null,
        image_path: v.imagePath,
        group_id: v.groupId || null,
        sort_order: Number(v.sortOrder),
        publish_at: publishAtFrom(v, before?.publish_at ?? null),
    };
    const { data, error } = id
        ? await supabase
              .from("ministries")
              .update(row)
              .eq("id", id)
              .select("id")
        : await supabase.from("ministries").insert(row).select("id");
    if (error) return failure(error.code, "Save ministry");
    if (!data.length) return { ok: false, error: "notFound" };
    await dropReplacedFile(supabase, before?.image_path ?? null, v.imagePath);
    return { ok: true, id: data[0].id };
}

/** Deletes a ministry and its image (content.manage); its department stays. */
export async function deleteMinistry(id: string): Promise<ContentActionResult> {
    await requirePermission("content.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("ministries")
        .delete()
        .eq("id", id)
        .select("image_path");
    if (error) return failure(error.code, "Delete ministry");
    if (!data.length) return { ok: false, error: "notFound" };
    await dropReplacedFile(supabase, data[0].image_path, null);
    return { ok: true, id };
}
