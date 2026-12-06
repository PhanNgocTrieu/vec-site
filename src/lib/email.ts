import "server-only";

// One way to send an email from server code (002 plan D7): the Resend HTTP API on Vercel,
// the Mailpit send API of Supabase local on a machine or in CI. No SDK: one fetch each.

export type Email = {
    /** "Name <address>" or a bare address. */
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    /** Plain text only: what visitors type is never rendered as HTML. */
    text: string;
};

type Env = Record<string, string | undefined>;

export type Transport =
    { kind: "resend"; apiKey: string } | { kind: "mailpit"; url: string };

/**
 * Resend when RESEND_API_KEY is set. Otherwise Mailpit, but never on Vercel: a deployment
 * without the key must fail loudly instead of sending nowhere.
 */
export function chooseTransport(env: Env): Transport | null {
    if (env.RESEND_API_KEY) {
        return { kind: "resend", apiKey: env.RESEND_API_KEY };
    }
    if (env.VERCEL || env.VERCEL_ENV) return null;
    if (env.MAILPIT_URL) return { kind: "mailpit", url: env.MAILPIT_URL };
    return null;
}

/** "Vision English Church <website@example.org>" → name and address. */
export function parseAddress(value: string): { name: string; email: string } {
    const match = /^\s*(.*?)\s*<([^<>\s]+)>\s*$/.exec(value);
    return match
        ? { name: match[1].replace(/^"|"$/g, ""), email: match[2] }
        : { name: "", email: value.trim() };
}

export function buildRequest(
    transport: Transport,
    email: Email,
): { url: string; init: RequestInit } {
    if (transport.kind === "resend") {
        return {
            url: "https://api.resend.com/emails",
            init: {
                method: "POST",
                headers: {
                    authorization: `Bearer ${transport.apiKey}`,
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    from: email.from,
                    to: [email.to],
                    ...(email.replyTo ? { reply_to: email.replyTo } : {}),
                    subject: email.subject,
                    text: email.text,
                }),
            },
        };
    }
    const from = parseAddress(email.from);
    const to = parseAddress(email.to);
    return {
        url: `${transport.url.replace(/\/$/, "")}/api/v1/send`,
        init: {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                From: { Email: from.email, Name: from.name },
                To: [{ Email: to.email, Name: to.name }],
                ...(email.replyTo
                    ? {
                          ReplyTo: [
                              { Email: parseAddress(email.replyTo).email },
                          ],
                      }
                    : {}),
                Subject: email.subject,
                Text: email.text,
            }),
        },
    };
}

export type SendResult = { ok: true } | { ok: false; code: string };

/**
 * Sends one email. Returns a short error code, never the email itself, so callers can log
 * the failure without personal data.
 */
export async function sendEmail(
    email: Email,
    env: Env = process.env,
    fetchFn: typeof fetch = fetch,
): Promise<SendResult> {
    const transport = chooseTransport(env);
    if (!transport) return { ok: false, code: "no-transport" };
    const { url, init } = buildRequest(transport, email);
    try {
        const res = await fetchFn(url, {
            ...init,
            signal: AbortSignal.timeout(10_000),
        });
        return res.ok
            ? { ok: true }
            : { ok: false, code: `${transport.kind}-${res.status}` };
    } catch {
        return { ok: false, code: `${transport.kind}-network` };
    }
}
