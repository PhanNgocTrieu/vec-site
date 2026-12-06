import "server-only";
import { createHmac } from "node:crypto";
import type { Email } from "./email";
import type { Contact, ContactTopic } from "./validation/contact";

// Contact form helpers that need server secrets (002 plan 4.1). Nothing here logs or keeps
// what the visitor wrote.

type Env = Record<string, string | undefined>;

export type ContactConfig = { inbox: string; from: string; rateSecret: string };

/** The contact settings, or the names of the missing variables. */
export function contactConfig(
    env: Env = process.env,
): { ok: true; config: ContactConfig } | { ok: false; missing: string[] } {
    const values = {
        CONTACT_INBOX: env.CONTACT_INBOX,
        CONTACT_FROM: env.CONTACT_FROM,
        CONTACT_RATE_SECRET: env.CONTACT_RATE_SECRET,
    };
    const missing = Object.entries(values)
        .filter(([, v]) => !v)
        .map(([k]) => k);
    if (missing.length) return { ok: false, missing };
    return {
        ok: true,
        config: {
            inbox: values.CONTACT_INBOX!,
            from: values.CONTACT_FROM!,
            rateSecret: values.CONTACT_RATE_SECRET!,
        },
    };
}

/**
 * Where a submission comes from, for the rate limit: a keyed hash of the IP. Without the
 * secret it cannot be turned back into the IP. No IP: one shared "unknown" source (plan S4).
 */
export function sourceHash(ip: string | null, secret: string): string {
    return createHmac("sha256", secret)
        .update(ip?.trim() || "unknown")
        .digest("hex");
}

/** The first address in x-forwarded-for (the client, as Vercel sets it). */
export function clientIp(forwardedFor: string | null): string | null {
    const first = forwardedFor?.split(",")[0]?.trim();
    return first || null;
}

const TOPIC_LABELS: Record<ContactTopic, string> = {
    first_visit: "Lần đầu đến thăm / First visit",
    prayer: "Xin cầu nguyện / Prayer request",
    other: "Câu hỏi khác / Other question",
};

const LANGUAGE_LABELS = { en: "English", vi: "Tiếng Việt" } as const;

/** Removes line breaks and other control characters (no header injection, one-line subject). */
export function oneLine(value: string): string {
    return value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim();
}

/**
 * The email to the church inbox: plain text, labels in both languages (whoever reads the
 * inbox), the language the visitor used so the reply can match it, and reply-to the visitor.
 */
export function buildContactEmail(
    contact: Contact,
    config: Pick<ContactConfig, "inbox" | "from">,
): Email {
    const name = oneLine(contact.name);
    return {
        from: config.from,
        to: config.inbox,
        replyTo: contact.email,
        subject: oneLine(`[Website] ${TOPIC_LABELS[contact.topic]} – ${name}`),
        text: [
            `Họ tên / Name: ${name}`,
            `Email: ${contact.email}`,
            `Chủ đề / Topic: ${TOPIC_LABELS[contact.topic]}`,
            `Ngôn ngữ / Language: ${LANGUAGE_LABELS[contact.locale]}`,
            "",
            "Nội dung / Message:",
            contact.message,
            "",
            "--",
            "Gửi từ form liên hệ trên website. Trả lời email này để trả lời người gửi.",
            "Sent from the website contact form. Reply to this email to answer the sender.",
        ].join("\n"),
    };
}
