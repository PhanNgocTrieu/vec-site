"use server";

import { saveOwnProfile } from "@/lib/auth/account";
import { requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { accountSchema, type AccountInput } from "@/lib/validation/account";
import {
    myDetailsSchema,
    myDetailsValues,
    type MyDetailsInput,
} from "@/lib/validation/my-details";

export type UpdateAccountResult = { ok: true } | { ok: false };

/** Saves my name and language. Checked again here: the browser's validation is a convenience. */
export async function updateAccount(
    input: AccountInput,
): Promise<UpdateAccountResult> {
    const user = await requireActiveUser();
    const parsed = accountSchema.safeParse(input);
    if (!parsed.success) return { ok: false };

    const { fullName, locale } = parsed.data;
    await saveOwnProfile(user, {
        fullName,
        ...(locale !== user.profile.locale && { locale }),
    });
    return { ok: true };
}

/** Why my details were not saved. Messages are keys under `MyDetails.errors`. */
export type MyDetailsError = "notLinked" | "stale" | "invalid" | "failed";
export type UpdateMyDetailsResult =
    { ok: true; version: number } | { ok: false; error: MyDetailsError };

/**
 * Saves the basic details of my own person record at once, without approval (004 US14,
 * plan D29). update_my_person() checks the record is mine, the fields and the version.
 */
export async function updateMyDetails(
    version: number,
    input: MyDetailsInput,
): Promise<UpdateMyDetailsResult> {
    await requireActiveUser();
    const parsed = myDetailsSchema.safeParse(input);
    if (!parsed.success || !Number.isInteger(version))
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("update_my_person", {
        p_values: myDetailsValues(parsed.data),
        p_version: version,
    });
    if (!error) return { ok: true, version: data };
    switch (error.code) {
        case "P0002":
            return { ok: false, error: "notLinked" };
        case "40001":
            return { ok: false, error: "stale" };
        case "23514":
        case "22007":
        case "22008":
        case "22P02":
            return { ok: false, error: "invalid" };
        default:
            console.error("update_my_person failed:", error.code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}
