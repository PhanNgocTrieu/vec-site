/**
 * Reads emails captured by the Mailpit server that ships with Supabase local
 * (`pnpm db:start`). Only for tests against the local stack: never point this
 * at a real mail service.
 */

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type MailpitAddress = { Address: string; Name: string };

type MailpitSummary = {
    ID: string;
    To: MailpitAddress[];
    Subject: string;
    Created: string;
};

export type MailpitMessage = {
    ID: string;
    To: MailpitAddress[];
    Subject: string;
    Text: string;
    HTML: string;
};

async function mailpit<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${MAILPIT_URL}/api/v1${path}`, init);
    if (!res.ok) {
        throw new Error(
            `Mailpit ${init?.method ?? "GET"} ${path} failed: ${res.status}`,
        );
    }
    const isJson = res.headers
        .get("content-type")
        ?.includes("application/json");
    return (isJson ? await res.json() : undefined) as T;
}

/** Deletes the messages sent to one address, so a test only sees its own emails. */
export async function clearMailbox(email: string): Promise<void> {
    await mailpit(`/search?query=${encodeURIComponent(`to:"${email}"`)}`, {
        method: "DELETE",
    });
}

/**
 * Waits for the newest email sent to `email` (optionally created after `since`)
 * and returns it in full.
 */
export async function waitForEmail(
    email: string,
    { since, timeoutMs = 15_000 }: { since?: Date; timeoutMs?: number } = {},
): Promise<MailpitMessage> {
    const deadline = Date.now() + timeoutMs;
    const query = encodeURIComponent(`to:"${email}"`);

    while (Date.now() < deadline) {
        const { messages } = await mailpit<{ messages: MailpitSummary[] }>(
            `/search?query=${query}&limit=1`,
        );
        const latest = messages[0];
        if (latest && (!since || new Date(latest.Created) >= since)) {
            return mailpit<MailpitMessage>(`/message/${latest.ID}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }

    throw new Error(`No email for ${email} within ${timeoutMs} ms`);
}

/**
 * Extracts the first standalone 6-digit sign-in code from an email body.
 * "Standalone" means not touching other letters or digits, so digits inside a
 * link token are never mistaken for a code.
 */
export function extractOtp(body: string): string {
    const match = body.match(/(?<![0-9A-Za-z])\d{6}(?![0-9A-Za-z])/);
    if (!match) {
        throw new Error("No 6-digit code found in email");
    }
    return match[0];
}
