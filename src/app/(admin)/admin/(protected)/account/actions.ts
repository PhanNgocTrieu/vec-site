"use server";

import { saveOwnProfile } from "@/lib/auth/account";
import { requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AVATAR_BUCKET, AVATAR_MAX_BYTES } from "@/lib/users/avatar";
import {
    accountSchema,
    emailChangeSchema,
    emailCodeSchema,
    type AccountInput,
    type EmailChangeInput,
    type EmailCodeInput,
} from "@/lib/validation/account";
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

/** Why an email change did not go through. Keys under `Account.emailChange.errors`. */
export type EmailChangeError =
    | "emailInvalid"
    | "same"
    | "taken"
    | "tooSoon"
    | "codeFormat"
    | "codeInvalid"
    | "noPending"
    | "failed";
export type EmailChangeResult =
    { ok: true } | { ok: false; error: EmailChangeError };

/** Maps a Supabase Auth error to what the form shows; logs only the code. */
function emailChangeFailure(code: string | undefined): EmailChangeResult {
    switch (code) {
        case "email_exists":
        case "user_already_exists":
            return { ok: false, error: "taken" };
        case "email_address_invalid":
        case "validation_failed":
            return { ok: false, error: "emailInvalid" };
        case "over_email_send_rate_limit":
        case "over_request_rate_limit":
            return { ok: false, error: "tooSoon" };
        case "otp_expired":
            return { ok: false, error: "codeInvalid" };
        default:
            console.error("Email change failed:", code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

/**
 * Step 1 of changing my sign-in email: Supabase Auth keeps the new address as pending and
 * sends a 6-digit code to it (template email_change). Nothing changes until the code is
 * entered. Asking again (another address, or a new code) replaces the pending one.
 */
export async function requestEmailChange(
    input: EmailChangeInput,
): Promise<EmailChangeResult> {
    const user = await requireActiveUser();
    const parsed = emailChangeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "emailInvalid" };
    if (parsed.data.email === user.profile.email.toLowerCase())
        return { ok: false, error: "same" };

    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({
        email: parsed.data.email,
    });
    return error ? emailChangeFailure(error.code) : { ok: true };
}

/**
 * Step 2: the code sent to the new address. It is checked against that address only, so
 * it proves the person can read it. Supabase then moves the sign-in email, and the
 * database copies it to the profile (sync_profile_email, audited).
 */
export async function confirmEmailChange(
    input: EmailCodeInput,
): Promise<EmailChangeResult> {
    await requireActiveUser();
    const parsed = emailCodeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "codeFormat" };

    const supabase = await createClient();
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError) return emailChangeFailure(userError.code);
    const pending = data.user.new_email;
    if (!pending) return { ok: false, error: "noPending" };

    const { error } = await supabase.auth.verifyOtp({
        email: pending,
        token: parsed.data.code,
        type: "email_change",
    });
    return error ? emailChangeFailure(error.code) : { ok: true };
}

/** Why my photo was not saved. Keys under `Account.avatar.errors`. */
export type AvatarError = "invalid" | "failed";
export type AvatarResult =
    { ok: true; path: string | null } | { ok: false; error: AvatarError };

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Points my profile at a new photo (or none) and deletes the previous file. The profile
 * guard lets me change only my own avatar_path; the audit log records it.
 */
async function setAvatarPath(
    supabase: Supabase,
    userId: string,
    path: string | null,
): Promise<AvatarResult> {
    const { data: before, error: readError } = await supabase
        .from("profiles")
        .select("avatar_path")
        .eq("id", userId)
        .single();
    if (readError) {
        console.error("Read avatar failed:", readError.code ?? "unknown");
        return { ok: false, error: "failed" };
    }
    const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: path })
        .eq("id", userId);
    if (error) {
        console.error("Save avatar failed:", error.code ?? "unknown");
        return { ok: false, error: "failed" };
    }
    if (before.avatar_path && before.avatar_path !== path) {
        // A leftover file is harmless (nobody links to it), so this is best effort.
        const { error: removeError } = await supabase.storage
            .from(AVATAR_BUCKET)
            .remove([before.avatar_path]);
        if (removeError) console.error("Remove old avatar failed");
    }
    return { ok: true, path };
}

/**
 * Saves my photo (spec 3.7). The browser has already cropped and shrunk it to a small
 * square JPEG; here it is checked again (size, JPEG signature) and uploaded with my
 * session, into my own folder, as a new file.
 */
export async function updateAvatar(formData: FormData): Promise<AvatarResult> {
    const user = await requireActiveUser();
    const file = formData.get("photo");
    if (
        !(file instanceof Blob) ||
        file.size === 0 ||
        file.size > AVATAR_MAX_BYTES
    )
        return { ok: false, error: "invalid" };
    const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
    if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const path = `${user.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, file, { contentType: "image/jpeg", upsert: false });
    if (error) {
        console.error(
            "Upload avatar failed:",
            "statusCode" in error ? String(error.statusCode) : "unknown",
        );
        return { ok: false, error: "failed" };
    }
    return setAvatarPath(supabase, user.id, path);
}

/** Removes my photo: my initials show again. */
export async function removeAvatar(): Promise<AvatarResult> {
    const user = await requireActiveUser();
    const supabase = await createClient();
    return setAvatarPath(supabase, user.id, null);
}
