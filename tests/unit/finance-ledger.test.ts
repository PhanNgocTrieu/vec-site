import { describe, expect, it } from "vitest";
import {
    balancesBy,
    monthParam,
    nextMonth,
    signedAmount,
} from "@/lib/finance/ledger";

// 006 T010 (plan D2, D3): the ledger's arithmetic, as finance_signed_amount() does it.
describe("signedAmount", () => {
    it("adds income, opening balances and transfers in", () => {
        expect(signedAmount("income", 100)).toBe(100);
        expect(signedAmount("opening", 100)).toBe(100);
        expect(signedAmount("transfer_in", 100)).toBe(100);
    });
    it("takes away expenses and transfers out", () => {
        expect(signedAmount("expense", 100)).toBe(-100);
        expect(signedAmount("transfer_out", 100)).toBe(-100);
    });
});

describe("balancesBy", () => {
    it("sums by key and skips voided rows", () => {
        const rows = [
            { fund: "a", kind: "opening", amount: 1000 },
            { fund: "a", kind: "expense", amount: 300 },
            {
                fund: "a",
                kind: "expense",
                amount: 999,
                voided_at: "2026-12-01",
            },
            { fund: "b", kind: "transfer_in", amount: 50 },
            { fund: "a", kind: "transfer_out", amount: 50 },
        ];
        const out = balancesBy(rows, (r) => r.fund);
        expect(out.get("a")).toBe(650);
        expect(out.get("b")).toBe(50);
    });
});

describe("monthParam", () => {
    it("accepts YYYY-MM only", () => {
        expect(monthParam("2026-11", "2026-12")).toBe("2026-11");
        expect(monthParam("2026-13", "2026-12")).toBe("2026-12");
        expect(monthParam(["2026-11"], "2026-12")).toBe("2026-12");
        expect(monthParam(undefined, "2026-12")).toBe("2026-12");
    });
});

describe("nextMonth", () => {
    it("rolls over the year", () => {
        expect(nextMonth("2026-11")).toBe("2026-12");
        expect(nextMonth("2026-12")).toBe("2027-01");
    });
});
