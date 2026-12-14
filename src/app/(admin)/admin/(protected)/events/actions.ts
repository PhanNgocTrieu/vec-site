"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireActiveUser } from "@/lib/auth/permissions";
import { fromTimeInput } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import {
    eventSchema,
    manualRegistrationSchema,
    type EventInput,
    type ManualRegistrationInput,
} from "@/lib/validation/events";

export type EventError =
    | "forbidden"
    | "invalid"
    | "slugTaken"
    | "stale"
    | "notFound"
    | "hasRegistrations"
    | "closed"
    | "duplicate"
    | "noFreeSeats"
    | "notFirst"
    | "failed";
export type EventResult<T = object> =
    ({ ok: true } & T) | { ok: false; error: EventError };

// The public event pages read events through the "events" cache tag (plan D14).
const refreshPublic = () => updateTag("events");

function failure(
    code: string | undefined,
    message: string | undefined,
    context: string,
): { ok: false; error: EventError } {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "23505") return { ok: false, error: "slugTaken" };
    if (code === "40001") return { ok: false, error: "stale" };
    if (code === "55000" && message === "no_free_seats")
        return { ok: false, error: "noFreeSeats" };
    if (code === "55000" && message === "not_first_on_waitlist")
        return { ok: false, error: "notFirst" };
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
        registration_enabled: v.registrationEnabled,
        capacity: v.capacity === "" ? null : Number(v.capacity),
        registration_deadline: v.registrationDeadline
            ? fromTimeInput(v.registrationDeadline)
            : null,
        questions: v.questions,
    };
}

/** Adds an event (US4). The database checks who may add it (can_manage_event_as()). */
export async function createEvent(
    input: EventInput,
): Promise<EventResult<{ id: string }>> {
    await requireActiveUser();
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
    if (error) return failure(error.code, error.message, "Create event");
    refreshPublic();
    return { ok: true, id: data.id };
}

/** Saves an event, unless someone else saved it meanwhile (version). */
export async function updateEvent(
    id: string,
    version: number,
    input: EventInput,
): Promise<EventResult> {
    await requireActiveUser();
    const parsed = eventSchema.safeParse(input);
    if (!parsed.success || !z.uuid().safeParse(id).success)
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data: current, error: readError } = await supabase
        .from("events")
        .select("published_at")
        .eq("id", id)
        .maybeSingle();
    if (readError)
        return failure(readError.code, readError.message, "Read event");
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
    if (error) return failure(error.code, error.message, "Update event");
    if (!data.length) return { ok: false, error: "stale" };
    refreshPublic();
    return { ok: true };
}

/** Cancels an event: it stays, with its registrations, marked cancelled. */
export async function setEventCancelled(
    id: string,
    cancelled: boolean,
): Promise<EventResult> {
    await requireActiveUser();
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .update({ cancelled_at: cancelled ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, error.message, "Cancel event");
    if (!data.length) return { ok: false, error: "notFound" };
    refreshPublic();
    return { ok: true };
}

/** Deletes an event that has no registration; one with registrations is cancelled. */
export async function deleteEvent(id: string): Promise<EventResult> {
    await requireActiveUser();
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { count, error: countError } = await supabase
        .from("event_registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", id);
    if (countError)
        return failure(
            countError.code,
            countError.message,
            "Count registrations",
        );
    if (count) return { ok: false, error: "hasRegistrations" };
    const { data, error } = await supabase
        .from("events")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, error.message, "Delete event");
    if (!data.length) return { ok: false, error: "notFound" };
    refreshPublic();
    return { ok: true };
}

/** Adds someone by hand (source "admin"); full events put them on the waiting list. */
export async function addRegistration(
    eventId: string,
    input: ManualRegistrationInput,
): Promise<EventResult<{ status: string }>> {
    await requireActiveUser();
    const parsed = manualRegistrationSchema.safeParse(input);
    if (!parsed.success || !z.uuid().safeParse(eventId).success)
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("register_for_event", {
        p_event_id: eventId,
        p_source: "admin",
        p_submission_id: null as unknown as string,
        p_full_name: parsed.data.fullName,
        p_email: parsed.data.email,
        p_phone: parsed.data.phone,
        p_guests: parsed.data.guests,
        p_answers: {},
    });
    if (error) return failure(error.code, error.message, "Add registration");
    const status = data[0]?.status;
    if (status === "closed") return { ok: false, error: "closed" };
    if (status === "duplicate") return { ok: false, error: "duplicate" };
    refreshPublic();
    return { ok: true, status };
}

async function registrationCall(
    fn: "promote_registration" | "cancel_registration",
    id: string,
): Promise<EventResult> {
    await requireActiveUser();
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase.rpc(fn, { p_id: id });
    if (error) return failure(error.code, error.message, fn);
    refreshPublic();
    return { ok: true };
}

/** Moves the first on the waiting list to registered, when a seat is free (D12). */
export async function promoteRegistration(id: string) {
    return registrationCall("promote_registration", id);
}

export async function cancelRegistration(id: string) {
    return registrationCall("cancel_registration", id);
}

export async function markAttended(
    id: string,
    attended: boolean,
): Promise<EventResult> {
    await requireActiveUser();
    if (!z.uuid().safeParse(id).success)
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("mark_registration_attended", {
        p_id: id,
        p_attended: attended,
    });
    if (error) return failure(error.code, error.message, "Mark attended");
    return { ok: true };
}
