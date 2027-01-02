"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    personColumns,
    quickPersonColumns,
    personSchema,
    quickPersonSchema,
    todayIso,
    type PersonInput,
    type QuickPersonInput,
} from "@/lib/validation/person";

export type Duplicate = {
    id: string;
    fullName: string;
    matches: string[];
};

export type PersonActionError = "notFound" | "stale" | "invalid" | "failed";
export type PersonActionResult =
    | { ok: true; id: string }
    | { ok: false; error: PersonActionError }
    | { ok: false; error: "duplicates"; duplicates: Duplicate[] };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Maps a database error to what the form shows; logs only the error code. */
function failure(
    code: string | undefined,
    context: string,
): PersonActionResult {
    switch (code) {
        case "23514":
        case "22023":
        case "22007":
        case "22008":
            return { ok: false, error: "invalid" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

/**
 * Adds a person (members.manage). Unless the user already chose "create anyway", a
 * possible duplicate (same name without accents, phone or email) is returned instead.
 */
export async function createPerson(
    input: PersonInput,
    { confirmDuplicate = false }: { confirmDuplicate?: boolean } = {},
): Promise<PersonActionResult> {
    await requirePermission("members.manage");
    const parsed = personSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;

    const supabase = await createClient();
    if (!confirmDuplicate) {
        const { data, error } = await supabase.rpc("possible_duplicates", {
            full_name: v.fullName,
            phone: v.phone || undefined,
            email: v.email || undefined,
        });
        if (error) return failure(error.code, "Find duplicates");
        if (data.length) {
            return {
                ok: false,
                error: "duplicates",
                duplicates: data.map((d) => ({
                    id: d.id,
                    fullName: d.full_name,
                    matches: d.matches,
                })),
            };
        }
    }

    const { data, error } = await supabase
        .from("people")
        .insert({
            ...personColumns(v),
            consent_on: v.consent ? todayIso() : null,
        })
        .select("id")
        .single();
    if (error) return failure(error.code, "Add person");
    return { ok: true, id: data.id };
}

/**
 * Saves a person (members.manage) if nobody changed them since the form was opened
 * (`version`). Otherwise "stale": the form keeps what was typed.
 */
export async function updatePerson(
    id: string,
    version: number,
    input: PersonInput,
): Promise<PersonActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id) || !Number.isInteger(version))
        return { ok: false, error: "notFound" };
    const parsed = personSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    return saveVersion(
        id,
        version,
        personColumns(parsed.data),
        parsed.data.consent,
    );
}

/** Saves what the popup of the list shows (members.manage); the other details stay. */
export async function updatePersonQuick(
    id: string,
    version: number,
    input: QuickPersonInput,
): Promise<PersonActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id) || !Number.isInteger(version))
        return { ok: false, error: "notFound" };
    const parsed = quickPersonSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    return saveVersion(id, version, quickPersonColumns(v), v.consent);
}

/** Writes the columns when nobody changed the person since `version`, else "stale". */
async function saveVersion(
    id: string,
    version: number,
    columns: Partial<ReturnType<typeof personColumns>>,
    consent: boolean,
): Promise<PersonActionResult> {
    const supabase = await createClient();
    const { data: current, error: readError } = await supabase
        .from("people")
        .select("consent_on, version")
        .eq("id", id)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read person");
    if (!current) return { ok: false, error: "notFound" };
    if (current.version !== version) return { ok: false, error: "stale" };

    const { data, error } = await supabase
        .from("people")
        .update({
            ...columns,
            // Keep the date consent was first recorded; untick clears it.
            consent_on: consent ? (current.consent_on ?? todayIso()) : null,
        })
        .eq("id", id)
        .eq("version", version)
        .select("id");
    if (error) return failure(error.code, "Update person");
    // Someone saved between the read and this update.
    if (!data.length) return { ok: false, error: "stale" };
    return { ok: true, id };
}

/**
 * Records that a member has agreed to their data being kept, as of today (members.manage).
 * Someone already confirmed keeps their date.
 */
export async function confirmConsent(id: string): Promise<{ ok: boolean }> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false };
    const supabase = await createClient();
    const { error } = await supabase
        .from("people")
        .update({ consent_on: todayIso() })
        .eq("id", id)
        .is("consent_on", null);
    if (error) console.error("Confirm consent failed:", error.code);
    return { ok: !error };
}

/**
 * Deletes a person's record (members.manage), whatever their activity (spec decision 73). A
 * record linked to an admin account stays: RLS deletes nothing, and the page says why.
 */
export async function deletePerson(
    id: string,
): Promise<
    { ok: true } | { ok: false; error: "notFound" | "hasAccount" | "failed" }
> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("people")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) {
        console.error("Delete person failed:", error.code);
        return { ok: false, error: "failed" };
    }
    if (data.length) return { ok: true };
    const { data: kept } = await supabase
        .from("people")
        .select("profile_id")
        .eq("id", id)
        .maybeSingle();
    return { ok: false, error: kept?.profile_id ? "hasAccount" : "notFound" };
}
