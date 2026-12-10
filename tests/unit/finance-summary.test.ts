import { describe, expect, it } from "vitest";
import { fundName, summarize, type SummaryRow } from "@/lib/finance/summary";

const row = (
    month: string,
    fund: string,
    income: number,
    expense: number,
    closing: number,
): SummaryRow => ({
    month,
    fund_id: fund,
    name_en: fund === "a" ? "General" : "Missions",
    name_vi: fund === "a" ? "Quỹ chung" : null,
    income,
    expense,
    closing_balance: closing,
});

const rows: SummaryRow[] = [
    row("2026-01-01", "a", 100, 40, 1060),
    row("2026-01-01", "b", 10, 0, 510),
    row("2026-02-01", "a", 200, 50, 1210),
    row("2026-02-01", "b", 0, 5, 505),
    row("2026-04-01", "a", 300, 0, 1510),
    row("2026-04-01", "b", 0, 0, 505),
    row("2026-05-01", "a", 999, 0, 2509),
    row("2026-05-01", "b", 0, 0, 505),
];

describe("finance totals page (006 US9)", () => {
    it("adds up the year to the last month shown, per fund and overall", () => {
        const s = summarize(rows, "2026-04-01", "en");
        expect(s.funds).toEqual([
            {
                id: "a",
                name: "General",
                income: 600,
                expense: 90,
                balance: 1510,
            },
            { id: "b", name: "Missions", income: 10, expense: 5, balance: 505 },
        ]);
        expect(s.total).toEqual({ income: 610, expense: 95, balance: 2015 });
    });

    it("groups months into quarters; a quarter's balance is its last month's", () => {
        const s = summarize(rows, "2026-04-01", "en");
        expect(
            s.quarters.map((q) => [
                q.quarter,
                q.income,
                q.expense,
                q.balance,
                q.months.length,
            ]),
        ).toEqual([
            [1, 310, 95, 1715, 2],
            [2, 300, 0, 2015, 1],
        ]);
    });

    it("narrows the months to one fund", () => {
        const s = summarize(rows, "2026-05-01", "en", "b");
        expect(
            s.quarters.flatMap((q) => q.months.map((m) => m.balance)),
        ).toEqual([510, 505, 505, 505]);
        expect(s.funds).toHaveLength(2);
    });

    it("names funds in the reader's language, falling back to the other", () => {
        expect(fundName(rows[0], "vi")).toBe("Quỹ chung");
        expect(fundName(rows[1], "vi")).toBe("Missions");
        expect(fundName({ name_en: null, name_vi: "Quỹ" }, "en")).toBe("Quỹ");
    });
});
