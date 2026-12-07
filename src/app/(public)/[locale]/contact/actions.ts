"use server";

import { headers } from "next/headers";
import {
    buildContactEmail,
    clientIp,
    contactConfig,
    sourceHash,
} from "@/lib/contact";
import { sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import {
    contactSchema,
    MIN_FILL_MS,
    type ContactInput,
} from "@/lib/validation/contact";

export type ContactResult =
    { ok: true } | { ok: false; error: "invalid" | "limited" | "failed" };

/**
 * The public contact form (002 spec US5, plan 4.1). Public: no sign-in. Never logs or
 * stores what the visitor wrote; logs one line, "contact: sent" or "contact: failed <code>".
 */
export async function sendContact(input: ContactInput): Promise<ContactResult> {
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const contact = parsed.data;

    // Bots: the hidden field is filled, or the form was sent too fast. They get a success
    // so they do not learn they were stopped; nothing is sent.
    if (contact.website || Date.now() - contact.startedAt < MIN_FILL_MS) {
        return { ok: true };
    }

    const settings = contactConfig();
    if (!settings.ok) {
        console.error(
            `contact: failed config (${settings.missing.join(", ")})`,
        );
        return { ok: false, error: "failed" };
    }
    const { config } = settings;

    const forwardedFor = (await headers()).get("x-forwarded-for");
    // TEMPORARY (002 plan S4, removed before merge): which header carries the visitor's
    // address. Only keyed-hash prefixes (as stored in the table), never an address.
    {
        const h = await headers();
        const tag = (v: string | null) =>
            v
                ? sourceHash(v.split(",")[0], config.rateSecret).slice(0, 6)
                : "-";
        const n = h.get("x-forwarded-for")?.split(",").length ?? 0;
        console.info(
            `contact: s4 xff=${tag(h.get("x-forwarded-for"))} n=${n} real=${tag(h.get("x-real-ip"))} vff=${tag(h.get("x-vercel-forwarded-for"))}`,
        );
    }
    const admin = createAdminClient();
    const { data: attempt, error: attemptError } = await admin.rpc(
        "contact_attempt",
        {
            p_submission_id: contact.submissionId,
            p_source_hash: sourceHash(
                clientIp(forwardedFor),
                config.rateSecret,
            ),
        },
    );
    if (attemptError) {
        console.error(`contact: failed rate-limit ${attemptError.code}`);
        return { ok: false, error: "failed" };
    }
    // The same submission again (a second click): the first one sends.
    if (attempt === "duplicate") return { ok: true };
    if (attempt === "limited") {
        console.warn("contact: limited");
        return { ok: false, error: "limited" };
    }

    const sent = await sendEmail(buildContactEmail(contact, config));
    if (!sent.ok) {
        console.error(`contact: failed ${sent.code}`);
        return { ok: false, error: "failed" };
    }
    await admin.rpc("contact_mark_sent", {
        p_submission_id: contact.submissionId,
    });
    console.info("contact: sent");
    return { ok: true };
}
