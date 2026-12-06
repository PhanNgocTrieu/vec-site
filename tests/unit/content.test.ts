import { describe, expect, it } from "vitest";
import { church, churchSchema } from "@/content/church";
import { funds, fundSchema, fundsSchema } from "@/content/giving";
import { launchProblems } from "@/content/launch";
import {
    isPlaceholder,
    placeholderFor,
    PLACEHOLDER_EN,
    PLACEHOLDER_VI,
} from "@/content/placeholder";

const realChurch = {
    address: "1 Example Street, District 1, Ho Chi Minh City",
    addressComplete: true,
    serviceTimes: [
        { id: "sunday-english", weekday: 0, time: "09:30", language: "en" },
    ],
    email: "hello@example.org",
    phone: "0900 000 000",
    social: [{ network: "facebook", url: "https://facebook.com/example" }],
};

// Clearly fake account (fake-data/fixtures/giving.ts has the ones used by tests).
const fund = {
    id: "general",
    bankBin: "970422",
    bankName: "MB Bank",
    accountNumber: "0000000001",
    accountHolder: "VISION FAKE CHURCH",
    transferNote: "DANG HIEN",
};

describe("church content", () => {
    it("the committed content is valid", () => {
        expect(churchSchema.safeParse(church).success).toBe(true);
    });

    it("accepts real values", () => {
        expect(churchSchema.safeParse(realChurch).success).toBe(true);
    });

    it.each([
        ["a time outside HH:mm", { time: "9:30" }],
        ["an hour above 23", { time: "24:00" }],
        ["a weekday above 6", { weekday: 7 }],
        ["an unknown service language", { language: "fr" }],
        ["an id with capitals", { id: "Sunday" }],
    ])("rejects a service time with %s", (_, change) => {
        const serviceTimes = [{ ...realChurch.serviceTimes[0], ...change }];
        expect(
            churchSchema.safeParse({ ...realChurch, serviceTimes }).success,
        ).toBe(false);
    });

    it("accepts an end time after the start, and rejects one before it", () => {
        const s = realChurch.serviceTimes[0];
        expect(
            churchSchema.safeParse({
                ...realChurch,
                serviceTimes: [{ ...s, time: "15:00", endTime: "17:00" }],
            }).success,
        ).toBe(true);
        expect(
            churchSchema.safeParse({
                ...realChurch,
                serviceTimes: [{ ...s, time: "15:00", endTime: "14:00" }],
            }).success,
        ).toBe(false);
    });

    it("rejects two services with one id", () => {
        const s = realChurch.serviceTimes[0];
        expect(
            churchSchema.safeParse({ ...realChurch, serviceTimes: [s, s] })
                .success,
        ).toBe(false);
    });

    it("rejects an invalid email and a non-https social link", () => {
        expect(
            churchSchema.safeParse({ ...realChurch, email: "nope" }).success,
        ).toBe(false);
        expect(
            churchSchema.safeParse({
                ...realChurch,
                social: [{ network: "facebook", url: "http://x.com" }],
            }).success,
        ).toBe(false);
    });
});

describe("giving funds", () => {
    it("the committed list is valid", () => {
        expect(fundsSchema.safeParse(funds).success).toBe(true);
    });

    it("accepts a valid fund", () => {
        expect(fundSchema.safeParse(fund).success).toBe(true);
    });

    it.each([
        ["diacritics", "DÂNG HIẾN"],
        ["lowercase", "dang hien"],
        ["more than 25 characters", "A".repeat(26)],
        ["punctuation", "DANG-HIEN"],
    ])("rejects a transfer note with %s", (_, transferNote) => {
        expect(fundSchema.safeParse({ ...fund, transferNote }).success).toBe(
            false,
        );
    });

    it("rejects a bank BIN that is not 6 digits and an account with symbols", () => {
        expect(
            fundSchema.safeParse({ ...fund, bankBin: "97042" }).success,
        ).toBe(false);
        expect(
            fundSchema.safeParse({ ...fund, accountNumber: "12-34" }).success,
        ).toBe(false);
    });

    it("rejects two funds with the same id, or the same account and note", () => {
        expect(fundsSchema.safeParse([fund, fund]).success).toBe(false);
        expect(
            fundsSchema.safeParse([fund, { ...fund, id: "other" }]).success,
        ).toBe(false);
        expect(
            fundsSchema.safeParse([
                fund,
                { ...fund, id: "missions", transferNote: "TRUYEN GIAO" },
            ]).success,
        ).toBe(true);
    });
});

describe("launchProblems (check:launch)", () => {
    const ready = {
        messages: { en: { A: { x: "Hello" } }, vi: { A: { x: "Xin chào" } } },
        church: churchSchema.parse(realChurch),
        funds: [fundSchema.parse(fund)],
    };

    it("is empty when everything has content", () => {
        expect(launchProblems(ready)).toEqual([]);
    });

    it("lists placeholders in messages, by locale and key", () => {
        expect(
            launchProblems({
                ...ready,
                messages: {
                    en: { A: { x: PLACEHOLDER_EN } },
                    vi: { A: { x: `Xem ${PLACEHOLDER_VI}` } },
                },
            }),
        ).toEqual([
            "messages/en.json: A.x has no content yet",
            "messages/vi.json: A.x has no content yet",
        ]);
    });

    it("lists placeholder church fields, no service times and no fund", () => {
        expect(
            launchProblems({
                ...ready,
                church: {
                    ...ready.church,
                    phone: PLACEHOLDER_EN,
                    serviceTimes: [],
                },
                funds: [],
            }),
        ).toEqual([
            "src/content/church.ts: phone has no content yet",
            "src/content/church.ts: no service times",
            "src/content/giving.ts: no giving fund",
        ]);
    });

    it("gives the placeholder in the page's language", () => {
        expect(placeholderFor("en")).toBe(PLACEHOLDER_EN);
        expect(placeholderFor("vi")).toBe(PLACEHOLDER_VI);
    });

    it("lists an address that is not complete yet", () => {
        expect(
            launchProblems({
                ...ready,
                church: {
                    ...ready.church,
                    address: "Đà Nẵng",
                    addressComplete: false,
                },
            }),
        ).toEqual([
            "src/content/church.ts: address is not complete (addressComplete is false)",
        ]);
    });

    it("recognises both placeholders", () => {
        expect(isPlaceholder(PLACEHOLDER_EN)).toBe(true);
        expect(isPlaceholder(PLACEHOLDER_VI)).toBe(true);
        expect(isPlaceholder("Welcome")).toBe(false);
    });
});
