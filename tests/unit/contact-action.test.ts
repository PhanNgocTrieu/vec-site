import { beforeEach, describe, expect, it, vi } from "vitest";

// 002 T009: the contact server action, with the database and email stubbed. The e2e test
// covers the real path; this covers what e2e cannot cause, such as the email service failing.

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
    headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));
const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
    createAdminClient: () => ({ rpc }),
}));
const sendEmail = vi.fn();
vi.mock("@/lib/email", () => ({ sendEmail: (e: unknown) => sendEmail(e) }));

const { sendContact } = await import("@/app/(public)/[locale]/contact/actions");

const env = {
    CONTACT_INBOX: "inbox@vision-fake.test",
    CONTACT_FROM: "Church <website@vision-fake.test>",
    CONTACT_RATE_SECRET: "test-secret",
};

const input = () => ({
    name: "Test Visitor",
    email: "visitor@vision-fake.test",
    topic: "other" as const,
    message: "Secret message text",
    consent: true as const,
    submissionId: "4b7c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d",
    startedAt: Date.now() - 10_000,
    website: "",
    locale: "en" as const,
});

let logs: string[];

beforeEach(() => {
    vi.unstubAllEnvs();
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    rpc.mockReset();
    sendEmail.mockReset();
    logs = [];
    for (const level of ["info", "warn", "error"] as const) {
        vi.spyOn(console, level).mockImplementation((...args) => {
            logs.push(args.join(" "));
        });
    }
});

describe("sendContact", () => {
    it("sends, marks the submission sent, and logs one line without personal data", async () => {
        rpc.mockResolvedValueOnce({ data: "ok", error: null });
        rpc.mockResolvedValueOnce({ data: null, error: null });
        sendEmail.mockResolvedValue({ ok: true });
        expect(await sendContact(input())).toEqual({ ok: true });
        expect(rpc).toHaveBeenNthCalledWith(1, "contact_attempt", {
            p_submission_id: input().submissionId,
            p_source_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
        });
        expect(rpc).toHaveBeenNthCalledWith(2, "contact_mark_sent", {
            p_submission_id: input().submissionId,
        });
        expect(logs).toEqual(["contact: sent"]);
    });

    it("reports a failed email, keeps no content in the log", async () => {
        rpc.mockResolvedValueOnce({ data: "ok", error: null });
        sendEmail.mockResolvedValue({ ok: false, code: "resend-500" });
        expect(await sendContact(input())).toEqual({
            ok: false,
            error: "failed",
        });
        expect(rpc).toHaveBeenCalledTimes(1);
        expect(logs).toEqual(["contact: failed resend-500"]);
        const all = logs.join(" ");
        for (const secret of [
            "Test Visitor",
            "visitor@",
            "Secret message",
            "203.0.113.9",
        ]) {
            expect(all).not.toContain(secret);
        }
    });

    it("refuses when over the limit, and treats a repeat as sent", async () => {
        rpc.mockResolvedValueOnce({ data: "limited", error: null });
        expect(await sendContact(input())).toEqual({
            ok: false,
            error: "limited",
        });
        rpc.mockResolvedValueOnce({ data: "duplicate", error: null });
        expect(await sendContact(input())).toEqual({ ok: true });
        expect(sendEmail).not.toHaveBeenCalled();
    });

    it("pretends success for bots: honeypot or too fast", async () => {
        expect(
            await sendContact({ ...input(), website: "https://spam.example" }),
        ).toEqual({ ok: true });
        expect(
            await sendContact({ ...input(), startedAt: Date.now() }),
        ).toEqual({ ok: true });
        expect(rpc).not.toHaveBeenCalled();
        expect(sendEmail).not.toHaveBeenCalled();
    });

    it("rejects invalid input, and fails clearly without configuration", async () => {
        expect(await sendContact({ ...input(), email: "nope" })).toEqual({
            ok: false,
            error: "invalid",
        });
        vi.stubEnv("CONTACT_RATE_SECRET", "");
        expect(await sendContact(input())).toEqual({
            ok: false,
            error: "failed",
        });
        expect(logs).toEqual(["contact: failed config (CONTACT_RATE_SECRET)"]);
    });
});
