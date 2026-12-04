"use server";

import { saveOwnProfile } from "@/lib/auth/account";
import { requireActiveUser } from "@/lib/auth/permissions";
import { accountSchema, type AccountInput } from "@/lib/validation/account";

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
