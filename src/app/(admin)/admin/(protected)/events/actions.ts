"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { publishAtFrom } from "@/lib/content/publish";
import { fromTimeInput } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import {
    publicEventSchema,
    type PublicEventInput,
} from "@/lib/validation/pages";

export type EventActionError = "invalid" | "notFound" | "failed";
export type EventActionResult =
    { ok: true } | { ok: false; error: EventActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): EventActionResult {
    if (["23514", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a public event (id null) or changes one (content.manage). */
export async function saveEvent(
    id: string | null,
    input: PublicEventInput,
): Promise<EventActionResult> {
    await requirePermission("content.manage");
    if (id !== null && !isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = publicEventSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const supabase = await createClient();

    let current: string | null = null;
    if (id) {
        const { data } = await supabase
            .from("public_events")
            .select("publish_at")
            .eq("id", id)
            .maybeSingle();
        if (!data) return { ok: false, error: "notFound" };
        current = data.publish_at;
    }
    const row = {
        title_en: v.titleEn || null,
        title_vi: v.titleVi || null,
        description_en: v.descriptionEn || null,
        description_vi: v.descriptionVi || null,
        location: v.location || null,
        starts_at: fromTimeInput(v.startsAt),
        ends_at: fromTimeInput(v.endsAt),
        featured: v.featured,
        publish_at: publishAtFrom(v, current),
    };
    if (id === null) {
        const { error } = await supabase.from("public_events").insert(row);
        return error ? failure(error.code, "Add event") : { ok: true };
    }
    const { data, error } = await supabase
        .from("public_events")
        .update(row)
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Save event");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a public event (content.manage). */
export async function deleteEvent(id: string): Promise<EventActionResult> {
    await requirePermission("content.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("public_events")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete event");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}
