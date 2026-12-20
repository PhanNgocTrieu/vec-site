"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    blockSchema,
    churchInfoSchema,
    isPublicPage,
    type BlockInput,
    type ChurchInfoInput,
} from "@/lib/validation/pages";

export type PageActionError = "invalid" | "notFound" | "failed";
export type PageActionResult =
    { ok: true } | { ok: false; error: PageActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): PageActionResult {
    if (["23514", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a block to a public page (id null) or changes one (content.manage). */
export async function saveBlock(
    page: string,
    id: string | null,
    input: BlockInput,
): Promise<PageActionResult> {
    await requirePermission("content.manage");
    if (!isPublicPage(page)) return { ok: false, error: "notFound" };
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = blockSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const row = {
        title_en: v.titleEn || null,
        title_vi: v.titleVi || null,
        body_en: v.bodyEn || null,
        body_vi: v.bodyVi || null,
        sort_order: Number(v.sortOrder),
        enabled: v.enabled,
    };
    const supabase = await createClient();
    if (id === null) {
        const { error } = await supabase
            .from("page_blocks")
            .insert({ ...row, page });
        return error ? failure(error.code, "Add block") : { ok: true };
    }
    const { data, error } = await supabase
        .from("page_blocks")
        .update(row)
        .eq("id", id)
        .eq("page", page)
        .select("id");
    if (error) return failure(error.code, "Save block");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a block (content.manage). */
export async function deleteBlock(id: string): Promise<PageActionResult> {
    await requirePermission("content.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("page_blocks")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete block");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Saves the church details, the one record (content.manage). */
export async function saveChurchInfo(
    input: ChurchInfoInput,
): Promise<PageActionResult> {
    await requirePermission("content.manage");
    const parsed = churchInfoSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("church_info")
        .update({
            address: v.address || null,
            service_times_en: v.serviceTimesEn || null,
            service_times_vi: v.serviceTimesVi || null,
            phone: v.phone || null,
            email: v.email || null,
            map_url: v.mapUrl || null,
            facebook_url: v.facebookUrl || null,
            youtube_url: v.youtubeUrl || null,
        })
        .eq("id", true)
        .select("id");
    if (error) return failure(error.code, "Save church details");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}
