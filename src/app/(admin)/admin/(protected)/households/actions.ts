"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    householdSchema,
    relationSchema,
    type HouseholdInput,
    type Relation,
} from "@/lib/validation/household";

export type HouseholdActionError =
    "invalid" | "notFound" | "alreadyHere" | "failed";
export type HouseholdActionResult =
    { ok: true; id: string } | { ok: false; error: HouseholdActionError };

export type PersonChoice = {
    id: string;
    fullName: string;
    householdName: string | null;
};

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): HouseholdActionResult {
    if (code === "23514" || code === "22023")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Creates a household (members.manage). It has no one until people are added. */
export async function createHousehold(
    input: HouseholdInput,
): Promise<HouseholdActionResult> {
    await requirePermission("members.manage");
    const parsed = householdSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("households")
        .insert({
            name: parsed.data.name,
            address: parsed.data.address || null,
        })
        .select("id")
        .single();
    return error
        ? failure(error.code, "Add household")
        : { ok: true, id: data.id };
}

/** Renames a household or changes its shared address (members.manage). */
export async function updateHousehold(
    id: string,
    input: HouseholdInput,
): Promise<HouseholdActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = householdSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("households")
        .update({
            name: parsed.data.name,
            address: parsed.data.address || null,
        })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update household");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** People matching a name, with their current household, to add to one. */
export async function findPeople(query: string): Promise<PersonChoice[]> {
    await requirePermission("members.manage");
    const q = query.trim().slice(0, 100);
    if (!q) return [];
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("person_lookup", {
        query: q,
        max_results: 10,
    });
    if (error) {
        console.error("Find people failed:", error.code);
        return [];
    }
    return data.map((p) => ({
        id: p.id,
        fullName: p.full_name,
        householdName: p.household_name,
    }));
}

/**
 * Puts a person in a household with a relation (members.manage). Someone in another
 * household leaves it (one household per person); a household left empty is archived
 * by the database.
 */
export async function addToHousehold(
    householdId: string,
    personId: string,
    relation: Relation,
): Promise<HouseholdActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(householdId) || !isUuid(personId))
        return { ok: false, error: "notFound" };
    if (!relationSchema.safeParse(relation).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data: current, error: readError } = await supabase
        .from("people")
        .select("household_id")
        .eq("id", personId)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read person");
    if (!current) return { ok: false, error: "notFound" };
    if (current.household_id === householdId)
        return { ok: false, error: "alreadyHere" };

    const { error } = await supabase
        .from("people")
        .update({ household_id: householdId, household_relation: relation })
        .eq("id", personId);
    // 23503: the household does not exist.
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    return error
        ? failure(error.code, "Add to household")
        : { ok: true, id: householdId };
}

/** Changes a member's relation in their household (members.manage). */
export async function setRelation(
    personId: string,
    relation: Relation,
): Promise<HouseholdActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    if (!relationSchema.safeParse(relation).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("people")
        .update({ household_relation: relation })
        .eq("id", personId)
        .not("household_id", "is", null)
        .select("household_id");
    if (error) return failure(error.code, "Change relation");
    return data.length
        ? { ok: true, id: data[0].household_id! }
        : { ok: false, error: "notFound" };
}

/** Takes a person out of their household (members.manage). */
export async function removeFromHousehold(
    personId: string,
): Promise<HouseholdActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("people")
        .update({ household_id: null, household_relation: null })
        .eq("id", personId)
        .select("id");
    if (error) return failure(error.code, "Remove from household");
    return data.length
        ? { ok: true, id: personId }
        : { ok: false, error: "notFound" };
}
