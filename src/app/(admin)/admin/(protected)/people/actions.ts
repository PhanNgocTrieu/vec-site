"use server";

import { z } from "zod";
import {
    can,
    requirePermission,
    type ActiveUser,
} from "@/lib/auth/permissions";
import {
    changeRequestFailure,
    type ChangeRequestError,
} from "@/lib/members/change-requests";
import { createClient } from "@/lib/supabase/server";
import { personChangeValues } from "@/lib/validation/member-change";
import {
    MILESTONE_FOR_ACTIVITY,
    personColumns,
    personSchema,
    todayIso,
    type PersonInput,
    type PersonValues,
} from "@/lib/validation/person";

export type Duplicate = {
    id: string;
    fullName: string;
    householdName: string | null;
    matches: string[];
};

export type PersonActionError = ChangeRequestError | "milestoneFailed";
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

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Adds the milestone that goes with a new inactive activity (plan 4.3), when the form
 * asked for it. The person is already saved: a failure is reported, not rolled back.
 */
/**
 * The form offers the milestone only to milestones.manage (plan D32): a request for it
 * without that permission is refused before anything is saved.
 */
const milestoneAllowed = (user: ActiveUser, v: PersonValues) =>
    v.activity === "active" ||
    !v.addMilestone ||
    can(user, "milestones.manage");

async function addActivityMilestone(
    supabase: Client,
    personId: string,
    v: PersonValues,
): Promise<boolean> {
    if (v.activity === "active" || !v.addMilestone) return true;
    const { error } = await supabase.from("milestones").insert({
        person_id: personId,
        type_code: MILESTONE_FOR_ACTIVITY[v.activity],
        occurred_on: v.milestoneOn,
        precision: "day",
    });
    if (error) console.error("Add milestone failed:", error.code);
    return !error;
}

/**
 * Adds a person (members.create: Secretary, System admin). Unless the user already chose "create anyway", a
 * possible duplicate (same name without accents, phone or email) is returned instead.
 */
export async function createPerson(
    input: PersonInput,
    { confirmDuplicate = false }: { confirmDuplicate?: boolean } = {},
): Promise<PersonActionResult> {
    const user = await requirePermission("members.create");
    const parsed = personSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    if (!milestoneAllowed(user, v)) return { ok: false, error: "invalid" };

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
                    householdName: d.household_name,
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

    if (!(await addActivityMilestone(supabase, data.id, v)))
        return { ok: false, error: "milestoneFailed" };
    return { ok: true, id: data.id };
}

/**
 * Sends a change request for a person (004 US11, plan D31; member_changes.request): the
 * record changes only when someone who oversees the person approves. Refused when the
 * record changed since the form was opened (`version`, plan D7). request_member_change
 * checks the scope again, reads the old values itself and drops unchanged fields. The
 * milestone that goes with leaving needs no approval (plan D32): it is added when the
 * request is sent.
 */
export async function requestPersonChange(
    id: string,
    version: number,
    input: PersonInput,
): Promise<PersonActionResult> {
    const user = await requirePermission("member_changes.request");
    if (!isUuid(id) || !Number.isInteger(version))
        return { ok: false, error: "notFound" };
    const parsed = personSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    if (!milestoneAllowed(user, v)) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data: current, error: readError } = await supabase
        .from("people")
        .select("activity, consent_on, version")
        .eq("id", id)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read person");
    if (!current) return { ok: false, error: "notFound" };
    if (current.version !== version) return { ok: false, error: "stale" };

    const { error } = await supabase.rpc("request_member_change", {
        p_person_id: id,
        p_values: personChangeValues(v, current.consent_on, todayIso()),
        p_version: version,
    });
    if (error) {
        const res = changeRequestFailure(error.code, "Request person change");
        return res.ok ? { ok: true, id } : res;
    }

    if (
        v.activity !== current.activity &&
        !(await addActivityMilestone(supabase, id, v))
    )
        return { ok: false, error: "milestoneFailed" };
    return { ok: true, id };
}
