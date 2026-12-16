"use server";

import { headers } from "next/headers";
import { clientIp, sourceHash } from "@/lib/contact";
import { createAdminClient } from "@/lib/supabase/admin";
import {
    publicRegistrationSchema,
    REGISTRATION_MIN_FILL_MS,
    type PublicRegistrationInput,
} from "@/lib/validation/events";

export type RegistrationResult =
    | { ok: true; status: "registered" | "waitlisted" | "duplicate" }
    | { ok: false; error: "invalid" | "closed" | "limited" | "failed" };

/**
 * The public registration form (005 US4, plan D13, section 4). Public: no sign-in, so it
 * runs with the secret key, after the same checks as the contact form of 002: schema,
 * hidden field and fill time, then the per-source counter (event_registration_attempt).
 * Never logs what the visitor wrote; logs one line, "event-registration: <result>".
 */
export async function registerForEvent(
    input: PublicRegistrationInput,
): Promise<RegistrationResult> {
    const parsed = publicRegistrationSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const form = parsed.data;

    // Bots: they get a success so they do not learn they were stopped; nothing is kept.
    if (
        form.website ||
        Date.now() - form.startedAt < REGISTRATION_MIN_FILL_MS
    ) {
        return { ok: true, status: "registered" };
    }

    // The IP is only hashed, with the secret the contact form uses (plan D13).
    const secret = process.env.CONTACT_RATE_SECRET;
    if (!secret) {
        console.error(
            "event-registration: failed config (CONTACT_RATE_SECRET)",
        );
        return { ok: false, error: "failed" };
    }
    const admin = createAdminClient();
    const forwardedFor = (await headers()).get("x-forwarded-for");
    const { data: attempt, error: attemptError } = await admin.rpc(
        "event_registration_attempt",
        {
            p_submission_id: form.submissionId,
            p_source_hash: sourceHash(clientIp(forwardedFor), secret),
        },
    );
    if (attemptError) {
        console.error(
            `event-registration: failed rate-limit ${attemptError.code}`,
        );
        return { ok: false, error: "failed" };
    }
    if (attempt === "limited") {
        console.warn("event-registration: limited");
        return { ok: false, error: "limited" };
    }
    // attempt "duplicate" (a second click): register_for_event finds the first row by
    // its submission id and answers "duplicate" below.

    const { data, error } = await admin.rpc("register_for_event", {
        p_event_id: form.eventId,
        p_source: "public",
        p_submission_id: form.submissionId,
        p_full_name: form.fullName,
        p_email: form.email,
        p_phone: form.phone,
        p_guests: form.guests,
        p_answers: form.answers,
    });
    if (error) {
        // 22023: unknown event or a required question left empty.
        console.error(`event-registration: failed ${error.code}`);
        return {
            ok: false,
            error: error.code === "22023" ? "invalid" : "failed",
        };
    }
    const status = data?.[0]?.status;
    console.info(`event-registration: ${status}`);
    if (status === "closed") return { ok: false, error: "closed" };
    if (
        status === "registered" ||
        status === "waitlisted" ||
        status === "duplicate"
    )
        return { ok: true, status };
    return { ok: false, error: "failed" };
}
