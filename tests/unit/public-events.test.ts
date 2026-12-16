import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
const { toPublicEvent } = await import("@/lib/events/public");
const { publicRegistrationSchema } = await import("@/lib/validation/events");

// 005 T012 (US4, plan D13, D14): the public sign-up form and how a published event is
// shown on the public site.

const valid = {
    eventId: "99999999-0000-4000-8000-000000000201",
    fullName: "Fake Visitor",
    email: "visitor@vision-fake.test",
    phone: "",
    guests: "1",
    answers: { diet: "None" },
    consent: true as const,
    submissionId: "0b7a3c5e-8f0d-4c55-9a51-2f7f1d1b6c2a",
    startedAt: 1,
    website: "",
};

const errorsOf = (input: unknown) => {
    const r = publicRegistrationSchema.safeParse(input);
    return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("public registration form", () => {
    it("accepts an email or a phone, and reads the number of guests", () => {
        const r = publicRegistrationSchema.parse(valid);
        expect(r.guests).toBe(1);
        expect(
            errorsOf({ ...valid, email: "", phone: "0900 000 000" }),
        ).toEqual([]);
    });

    it("needs a name, a way to reach the visitor and consent", () => {
        expect(errorsOf({ ...valid, fullName: " " })).toContain("nameRequired");
        expect(errorsOf({ ...valid, email: "", phone: "" })).toContain(
            "contactRequired",
        );
        expect(errorsOf({ ...valid, email: "not-an-email" })).toContain(
            "emailInvalid",
        );
        expect(errorsOf({ ...valid, consent: false })).toContain(
            "consentRequired",
        );
    });

    it("keeps guests between 0 and 20 and answers short", () => {
        expect(errorsOf({ ...valid, guests: "21" })).toContain("guestsInvalid");
        expect(errorsOf({ ...valid, guests: "-1" })).toContain("guestsInvalid");
        expect(
            errorsOf({ ...valid, answers: { diet: "x".repeat(501) } }),
        ).toContain("answerTooLong");
    });
});

describe("toPublicEvent", () => {
    const now = Date.parse("2027-01-10T00:00:00Z");
    const row = {
        id: "e1",
        slug: "fake-event",
        title_en: "Fake event",
        title_vi: null,
        description_en: null,
        description_vi: "Mô tả giả",
        location: "Fake hall",
        starts_at: "2027-01-20T12:00:00Z",
        ends_at: null,
        cancelled_at: null,
        registration_enabled: true,
        registration_deadline: null,
        questions: [
            { id: "diet", labelEn: "Food?", labelVi: "", required: true },
        ],
    };

    it("shows the reader's language, else the other one", () => {
        const vi = toPublicEvent(row, "vi", now);
        expect(vi.title).toBe("Fake event");
        expect(vi.description).toBe("Mô tả giả");
        expect(vi.questions).toEqual([
            { id: "diet", label: "Food?", required: true },
        ]);
        expect(toPublicEvent(row, "en", now).description).toBe("Mô tả giả");
    });

    it("is open for sign-up until the deadline, the end, or a cancellation", () => {
        expect(toPublicEvent(row, "en", now).registrationOpen).toBe(true);
        expect(
            toPublicEvent(
                { ...row, registration_deadline: "2027-01-09T00:00:00Z" },
                "en",
                now,
            ).registrationOpen,
        ).toBe(false);
        expect(
            toPublicEvent(
                { ...row, cancelled_at: "2027-01-05T00:00:00Z" },
                "en",
                now,
            ),
        ).toMatchObject({ cancelled: true, registrationOpen: false });
        const past = toPublicEvent(
            { ...row, starts_at: "2027-01-01T00:00:00Z" },
            "en",
            now,
        );
        expect(past).toMatchObject({ over: true, registrationOpen: false });
        expect(
            toPublicEvent({ ...row, registration_enabled: false }, "en", now),
        ).toMatchObject({
            registrationEnabled: false,
            registrationOpen: false,
        });
    });
});
