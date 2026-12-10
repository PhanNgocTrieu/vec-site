"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    pastoralNoteSchema,
    type PastoralNoteInput,
} from "@/lib/validation/pastoral-note";

export type NoteError = "invalid" | "forbidden" | "notFound" | "failed";
export type NoteResult = { ok: true } | { ok: false; error: NoteError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): NoteResult {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "23514") return { ok: false, error: "invalid" };
    // 23503: the person no longer exists.
    if (code === "23503") return { ok: false, error: "notFound" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/**
 * Adds a pastoral note about a person (004 US7). Whose notes may be written is decided by
 * RLS (plan D25: everyone for members.view, the current members of their groups for a
 * group lead); the author is always the signed-in user.
 */
export async function addPastoralNote(
    personId: string,
    input: PastoralNoteInput,
): Promise<NoteResult> {
    await requirePermission("pastoral_notes.access");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    const parsed = pastoralNoteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase.from("pastoral_notes").insert({
        person_id: personId,
        visited_on: parsed.data.visitedOn,
        body: parsed.data.body,
    });
    return error ? failure(error.code, "Add pastoral note") : { ok: true };
}

/** Changes the date and text of the user's own note; RLS refuses anyone else's. */
export async function editPastoralNote(
    noteId: string,
    input: PastoralNoteInput,
): Promise<NoteResult> {
    await requirePermission("pastoral_notes.access");
    if (!isUuid(noteId)) return { ok: false, error: "notFound" };
    const parsed = pastoralNoteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("pastoral_notes")
        .update({
            visited_on: parsed.data.visitedOn,
            body: parsed.data.body,
        })
        .eq("id", noteId)
        .select("id");
    if (error) return failure(error.code, "Edit pastoral note");
    // Not the author, the person left the user's scope, or the note is gone.
    return data.length ? { ok: true } : { ok: false, error: "forbidden" };
}
