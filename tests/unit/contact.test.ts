import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { buildContactEmail, clientIp, contactConfig, oneLine, sourceHash } =
    await import("@/lib/contact");
const { buildRequest, chooseTransport, parseAddress, sendEmail } =
    await import("@/lib/email");
const { contactSchema, MESSAGE_MAX } = await import("@/lib/validation/contact");

// 002 T008: contact form schema, the email to the church inbox, and how it is sent.

const valid = {
    name: "Test Visitor",
    email: "Visitor@Example.TEST",
    topic: "prayer",
    message: "Please pray for my family.",
    consent: true,
    submissionId: "4b7c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d",
    startedAt: "1765000000000",
    website: "",
    locale: "vi",
};

const errorsOf = (input: Record<string, unknown>) => {
    const result = contactSchema.safeParse(input);
    return result.success
        ? {}
        : Object.fromEntries(
              result.error.issues.map((i) => [String(i.path[0]), i.message]),
          );
};

describe("contactSchema", () => {
    it("accepts a complete form and normalises it", () => {
        const parsed = contactSchema.parse(valid);
        expect(parsed.email).toBe("visitor@example.test");
        expect(parsed.startedAt).toBe(1765000000000);
    });

    it("reports each missing field with its message key", () => {
        expect(
            errorsOf({
                ...valid,
                name: " ",
                email: "",
                topic: "",
                message: "",
                consent: false,
            }),
        ).toEqual({
            name: "nameRequired",
            email: "emailRequired",
            topic: "topicRequired",
            message: "messageRequired",
            consent: "consentRequired",
        });
    });

    it("rejects a wrong email, too long values, and no consent", () => {
        expect(errorsOf({ ...valid, email: "not-an-email" })).toEqual({
            email: "emailInvalid",
        });
        expect(errorsOf({ ...valid, name: "x".repeat(121) })).toEqual({
            name: "nameTooLong",
        });
        expect(
            errorsOf({ ...valid, message: "x".repeat(MESSAGE_MAX + 1) }),
        ).toEqual({ message: "messageTooLong" });
        expect(errorsOf({ ...valid, consent: undefined })).toEqual({
            consent: "consentRequired",
        });
    });

    it("needs a submission id and the page language", () => {
        expect(errorsOf({ ...valid, submissionId: "1" })).toHaveProperty(
            "submissionId",
        );
        expect(errorsOf({ ...valid, locale: "fr" })).toHaveProperty("locale");
    });
});

describe("contact email", () => {
    const config = {
        inbox: "inbox@vision-fake.test",
        from: "Vision English Church <website@vision-fake.test>",
    };

    it("is plain text to the inbox, replying to the visitor, with the language", () => {
        const email = buildContactEmail(contactSchema.parse(valid), config);
        expect(email).toMatchObject({
            from: config.from,
            to: config.inbox,
            replyTo: "visitor@example.test",
            subject: "[Website] Xin cầu nguyện / Prayer request – Test Visitor",
        });
        expect(email.text).toContain("Ngôn ngữ / Language: Tiếng Việt");
        expect(email.text).toContain("Please pray for my family.");
        expect(email).not.toHaveProperty("html");
    });

    it("keeps line breaks out of the subject", () => {
        const email = buildContactEmail(
            contactSchema.parse({
                ...valid,
                name: "Eve\r\nBcc: someone@example.test",
            }),
            config,
        );
        expect(email.subject).not.toMatch(/[\r\n]/);
        expect(email.subject).toContain("Eve Bcc: someone@example.test");
        expect(oneLine("a\u2028b\tc")).toBe("a b c");
    });

    it("keeps HTML as text", () => {
        const email = buildContactEmail(
            contactSchema.parse({ ...valid, message: "<b>hi</b>" }),
            config,
        );
        expect(email.text).toContain("<b>hi</b>");
    });
});

describe("rate limit source", () => {
    it("is a keyed hash, not the IP", () => {
        const hash = sourceHash("203.0.113.7", "secret-a");
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        expect(hash).not.toContain("203");
        expect(sourceHash("203.0.113.7", "secret-b")).not.toBe(hash);
        expect(sourceHash(null, "s")).toBe(sourceHash("unknown", "s"));
    });

    it("takes the client from x-forwarded-for", () => {
        expect(clientIp("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
        expect(clientIp(null)).toBeNull();
        expect(clientIp(" ")).toBeNull();
    });
});

describe("contactConfig", () => {
    it("names the missing variables", () => {
        expect(contactConfig({ CONTACT_INBOX: "a@b.test" })).toEqual({
            ok: false,
            missing: ["CONTACT_FROM", "CONTACT_RATE_SECRET"],
        });
        expect(
            contactConfig({
                CONTACT_INBOX: "a@b.test",
                CONTACT_FROM: "c@d.test",
                CONTACT_RATE_SECRET: "s",
            }).ok,
        ).toBe(true);
    });
});

describe("sendEmail transport", () => {
    it("uses Resend when the key is set, Mailpit off Vercel, nothing otherwise", () => {
        expect(chooseTransport({ RESEND_API_KEY: "re_x" })).toEqual({
            kind: "resend",
            apiKey: "re_x",
        });
        expect(
            chooseTransport({ MAILPIT_URL: "http://127.0.0.1:54324" }),
        ).toEqual({ kind: "mailpit", url: "http://127.0.0.1:54324" });
        expect(
            chooseTransport({ MAILPIT_URL: "http://x", VERCEL_ENV: "preview" }),
        ).toBeNull();
        expect(chooseTransport({})).toBeNull();
    });

    it("builds the Resend and Mailpit requests", () => {
        const email = {
            from: "Church <website@vision-fake.test>",
            to: "inbox@vision-fake.test",
            replyTo: "guest@vision-fake.test",
            subject: "S",
            text: "T",
        };
        const resend = buildRequest({ kind: "resend", apiKey: "re_x" }, email);
        expect(resend.url).toBe("https://api.resend.com/emails");
        expect(JSON.parse(String(resend.init.body))).toEqual({
            from: email.from,
            to: [email.to],
            reply_to: email.replyTo,
            subject: "S",
            text: "T",
        });
        const mailpit = buildRequest(
            { kind: "mailpit", url: "http://127.0.0.1:54324/" },
            email,
        );
        expect(mailpit.url).toBe("http://127.0.0.1:54324/api/v1/send");
        expect(JSON.parse(String(mailpit.init.body))).toEqual({
            From: { Email: "website@vision-fake.test", Name: "Church" },
            To: [{ Email: email.to, Name: "" }],
            ReplyTo: [{ Email: email.replyTo }],
            Subject: "S",
            Text: "T",
        });
        expect(parseAddress('"A B" <a@b.test>')).toEqual({
            name: "A B",
            email: "a@b.test",
        });
    });

    it("returns a short code on failure, never the email", async () => {
        const email = {
            from: "a@b.test",
            to: "c@d.test",
            subject: "S",
            text: "secret",
        };
        expect(await sendEmail(email, {})).toEqual({
            ok: false,
            code: "no-transport",
        });
        const failing = vi.fn(async () => new Response("", { status: 422 }));
        expect(
            await sendEmail(email, { RESEND_API_KEY: "k" }, failing),
        ).toEqual({ ok: false, code: "resend-422" });
        const offline = vi.fn(async () => {
            throw new Error("secret");
        });
        expect(
            await sendEmail(email, { MAILPIT_URL: "http://x" }, offline),
        ).toEqual({ ok: false, code: "mailpit-network" });
        const ok = vi.fn(async () => new Response("{}", { status: 200 }));
        expect(await sendEmail(email, { RESEND_API_KEY: "k" }, ok)).toEqual({
            ok: true,
        });
    });
});

describe("environment variables", () => {
    it("no contact or email setting is public (NEXT_PUBLIC_)", () => {
        const files = [
            ".env.example",
            "scripts/write-local-env.mts",
            "src/lib/email.ts",
            "src/lib/contact.ts",
        ].map((f) => readFileSync(f, "utf8"));
        for (const source of files) {
            expect(source).not.toMatch(/NEXT_PUBLIC_(RESEND|CONTACT|MAILPIT)/);
        }
    });
});
