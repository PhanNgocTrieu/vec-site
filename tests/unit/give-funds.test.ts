import { describe, expect, it } from "vitest";
import { selectFunds, shouldUseFakeFunds } from "@/content/give-funds";
import { funds } from "@/content/giving";
import { fakeFunds } from "../../fake-data/fixtures/giving";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

// 002 T006, plan S2: fake funds never reach a Vercel build (preview or production).
describe("selectFunds", () => {
    it("uses the real funds by default", () => {
        expect(selectFunds({})).toBe(funds);
        expect(selectFunds({ E2E_FAKE_FUNDS: "0" })).toBe(funds);
    });

    it("uses the fake funds only with E2E_FAKE_FUNDS=1 off Vercel", () => {
        expect(selectFunds({ E2E_FAKE_FUNDS: "1" })).toBe(fakeFunds);
    });

    it.each([
        { VERCEL: "1" },
        { VERCEL_ENV: "production" },
        { VERCEL_ENV: "preview" },
        { VERCEL_ENV: "development" },
    ])("never uses fake funds on Vercel (%o)", (vercel) => {
        expect(shouldUseFakeFunds({ E2E_FAKE_FUNDS: "1", ...vercel })).toBe(
            false,
        );
        expect(selectFunds({ E2E_FAKE_FUNDS: "1", ...vercel })).toBe(funds);
    });
});

describe("fund names", () => {
    it.each([...funds, ...fakeFunds].map((f) => f.id))(
        "%s has a name in both languages",
        (id) => {
            for (const messages of [en, vi]) {
                const names = messages.Give.funds as Record<
                    string,
                    { name: string }
                >;
                expect(names[id]?.name).toBeTruthy();
            }
        },
    );
});
