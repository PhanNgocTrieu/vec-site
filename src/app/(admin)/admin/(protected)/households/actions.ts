"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    changeRequestFailure,
    type ChangeRequestResult,
} from "@/lib/members/change-requests";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import {
    householdSchema,
    relationSchema,
    type HouseholdInput,
    type Relation,
} from "@/lib/validation/household";

/*
 * Households change only through change requests (004 US3, plan D31; member_changes.
 * request): a new household, its name and address, who is in it and as what. Each action
 * sends one request; the database checks that the user is responsible for the person (or
 * someone in the household) and someone who oversees them approves.
 */

const isUuid = (id: string) => z.uuid().safeParse(id).success;

async function sendPersonRequest(
    personId: string,
    values: { [column: string]: Json },
    context: string,
): Promise<ChangeRequestResult> {
    const supabase = await createClient();
    const { error } = await supabase.rpc("request_member_change", {
        p_person_id: personId,
        p_values: values,
    });
    return error ? changeRequestFailure(error.code, context) : { ok: true };
}

/** Asks for a new household with this person in it (they leave their current one). */
export async function requestNewHousehold(
    input: HouseholdInput,
    personId: string,
    relation: Relation,
): Promise<ChangeRequestResult> {
    await requirePermission("member_changes.request");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    const parsed = householdSchema.safeParse(input);
    if (!parsed.success || !relationSchema.safeParse(relation).success)
        return { ok: false, error: "invalid" };
    return sendPersonRequest(
        personId,
        {
            household_relation: relation,
            new_household: {
                name: parsed.data.name,
                address: parsed.data.address || null,
            },
        },
        "Request new household",
    );
}

/** Asks for a household's name or shared address to change. */
export async function requestHouseholdChange(
    id: string,
    version: number,
    input: HouseholdInput,
): Promise<ChangeRequestResult> {
    await requirePermission("member_changes.request");
    if (!isUuid(id) || !Number.isInteger(version))
        return { ok: false, error: "notFound" };
    const parsed = householdSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("request_household_change", {
        p_household_id: id,
        p_values: {
            name: parsed.data.name,
            address: parsed.data.address || null,
        },
        p_version: version,
    });
    return error
        ? changeRequestFailure(error.code, "Request household change")
        : { ok: true };
}

/** People matching a name, with their current household, to suggest for one. */
export async function findPeople(query: string): Promise<PersonChoice[]> {
    await requirePermission("member_changes.request");
    return lookupPeople(await createClient(), query);
}

/**
 * Asks for a person to join a household with a relation. Someone in another household
 * leaves it once approved (one household per person).
 */
export async function requestJoinHousehold(
    householdId: string,
    personId: string,
    relation: Relation,
): Promise<ChangeRequestResult> {
    await requirePermission("member_changes.request");
    if (!isUuid(householdId) || !isUuid(personId))
        return { ok: false, error: "notFound" };
    if (!relationSchema.safeParse(relation).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data: person, error: readError } = await supabase
        .from("people")
        .select("household_id")
        .eq("id", personId)
        .maybeSingle();
    if (readError) return changeRequestFailure(readError.code, "Read person");
    if (person?.household_id === householdId)
        return { ok: false, error: "alreadyHere" };

    return sendPersonRequest(
        personId,
        { household_id: householdId, household_relation: relation },
        "Request join household",
    );
}

/** Asks for a member's relation in their household to change. */
export async function requestRelation(
    personId: string,
    relation: Relation,
): Promise<ChangeRequestResult> {
    await requirePermission("member_changes.request");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    if (!relationSchema.safeParse(relation).success)
        return { ok: false, error: "invalid" };
    return sendPersonRequest(
        personId,
        { household_relation: relation },
        "Request relation",
    );
}

/** Asks for a person to leave their household. */
export async function requestLeaveHousehold(
    personId: string,
): Promise<ChangeRequestResult> {
    await requirePermission("member_changes.request");
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    return sendPersonRequest(
        personId,
        { household_id: null, household_relation: null },
        "Request leave household",
    );
}
