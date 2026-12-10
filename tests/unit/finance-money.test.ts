import { describe, expect, it } from "vitest";
import { formatVnd, MAX_VND, parseVnd } from "@/lib/finance/money";
import {
    monthRange,
    quarterOf,
    quarterRange,
    todayInVietnam,
    yearParam,
    yearRange,
} from "@/lib/finance/periods";

describe("parseVnd (006 edge cases: whole VND, both ways of writing)", () => {
    it.each([
        ["1500000", 1500000],
        ["1.500.000", 1500000],
        ["1,500,000", 1500000],
        ["1 500 000", 1500000],
        [" 2.000.000đ ", 2000000],
        ["2.000.000 ₫", 2000000],
        ["450000 VND", 450000],
        ["100.000.000.000", MAX_VND],
    ])("reads %j", (text, value) => {
        expect(parseVnd(text)).toBe(value);
    });

    it.each([
        "",
        "0",
        "-5000",
        "1.5",
        "1,50",
        "1.500,000",
        "1.5000.000",
        "12a",
        "100.000.000.001",
        "1e6",
    ])("refuses %j", (text) => {
        expect(parseVnd(text)).toBeNull();
    });
});

describe("formatVnd", () => {
    it("writes amounts in the reader's language, without decimals", () => {
        expect(formatVnd(1500000, "vi").replace(/\s/g, " ")).toBe(
            "1.500.000 ₫",
        );
        expect(formatVnd(1500000, "en")).toBe("₫1,500,000");
    });
});

describe("report periods (006 US9)", () => {
    it("gives months, quarters and years as ranges of first days", () => {
        expect(monthRange(2026, 2)).toEqual({
            from: "2026-02-01",
            to: "2026-02-01",
        });
        expect(quarterRange(2026, 4)).toEqual({
            from: "2026-10-01",
            to: "2026-12-01",
        });
        expect(yearRange(2026)).toEqual({
            from: "2026-01-01",
            to: "2026-12-01",
        });
        expect([1, 3, 4, 12].map(quarterOf)).toEqual([1, 1, 2, 4]);
    });

    it("uses the date in Vietnam", () => {
        expect(todayInVietnam(new Date("2026-12-31T18:00:00Z"))).toBe(
            "2027-01-01",
        );
    });

    it("reads a year parameter safely", () => {
        expect(yearParam("2025", 2026)).toBe(2025);
        expect(yearParam(["2024"], 2026)).toBe(2024);
        expect(yearParam("abc", 2026)).toBe(2026);
        expect(yearParam("1800", 2026)).toBe(2026);
        expect(yearParam(undefined, 2026)).toBe(2026);
    });
});
