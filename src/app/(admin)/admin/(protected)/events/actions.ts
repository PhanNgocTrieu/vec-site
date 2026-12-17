"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { fromTimeInput } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import { eventSchema, type EventInput } from "@/lib/validation/events";

export type EventError =
    "forbidden" | "invalid" | "slugTaken" | "stale" | "notFound" | "failed";
export type EventResult<T = object> =
    ({ ok: true } & T) | { ok: false; error: EventError };

// The public event pages read events through the "events" cache tag.
const refreshPublic = () => updateTag("events");

function failure(
    code: string | undefined,
    context: string,
): { ok: false; error: EventError } {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "23505") return { ok: false, error: "slugTaken" };
    if (code === "40001") return { ok: false, error: "stale" };
    if (code === "22023" || code === "23514")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

const nullable = (v: string) => (v === "" ? null : v);

function columns(v: z.output<typeof eventSchema>) {
    const isPublic = v.audience === "public";
    return {
        slug: v.slug,
        title_en: nullable(v.titleEn),
        title_vi: nullable(v.titleVi),
        description_en: nullable(v.descriptionEn),
        description_vi: nullable(v.descriptionVi),
        location: nullable(v.location),
        starts_at: fromTimeInput(v.startsAt),
        ends_at: v.endsAt ? fromTimeInput(v.endsAt) : null,
        is_public: isPublic,
        group_id: isPublic ? null : v.audience,
    };
}

/** Adds an event (events.manage; RLS checks it again). */
export async function createEvent(
    input: EventInput,
): Promise<EventResult<{ id: string }>> {
    await requirePermission("events.manage");
    const parsed = eventSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .insert({
            ...columns(parsed.data),
            published_at: parsed.data.published
                ? new Date().toISOString()
                : null,
        })
        .select("id")
        .single();
    if (error) return failure(error.code, "Create event");
    refreshPublic();
    return { ok: true, id: data.id };
}

/** Saves an event, unless someone else saved it meanwhile (version). */
export async function updateEvent(
    id: string,
    version: number,
    input: EventInput,
): Promise<EventResult> {
    await requirePermission("events.manage");
    const parsed = eventSchema.safeParse(input);
    if (!parsed.success || !z.uuid().safeParse(id).success)
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data: current, error: readError } = await supabase
        .from("events")
        .select("published_at")
        .eq("id", id)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read event");
    if (!current) return { ok: false, error: "notFound" };
    const { data, error } = await supabase
        .from("events")
        .update({
            ...columns(parsed.data),
            published_at: parsed.data.published
                ? (current.published_at ?? new Date().toISOString())
                : null,
        })
        .eq("id", id)
        .eq("version", version)
        .select("id");
    if (error) return failure(error.code, "Update event");
    if (!data.length) return { ok: false, error: "stale" };
    refreshPublic();
    return { ok: true };
}

/** Cancels an event (it stays, marked cancelled), or brings it back. */
export async function setEventCancelled(
    id: string,
    cancelled: boolean,
): Promise<EventResult> {
    await requirePermission("events.manage");
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .update({ cancelled_at: cancelled ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Cancel event");
    if (!data.length) return { ok: false, error: "notFound" };
    refreshPublic();
    return { ok: true };
}

/** Deletes an event. */
export async function deleteEvent(id: string): Promise<EventResult> {
    await requirePermission("events.manage");
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete event");
    if (!data.length) return { ok: false, error: "notFound" };
    refreshPublic();
    return { ok: true };
}
