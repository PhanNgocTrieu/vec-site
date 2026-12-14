import { describe, expect, it } from "vitest";
import { summarySheet } from "@/lib/attendance/export";
import { countText, summaryRows, yearChoices } from "@/lib/attendance/summary";

// 005 T010 (US5): "-" for a year without data, names in the reader's language, the years
// offered, and the columns of the Excel file.
describe("yearly attendance totals", () => {
    it('shows "-" for a year without data, else the number', () => {
        expect(countText(null)).toBe("-");
        expect(countText(0)).toBe("0");
        expect(countText(12)).toBe("12");
    });

    it("names the groups in the reader's language, falling back to the other", () => {
        const data = [
            {
                person_id: "p1",
                full_name: "Fake A",
                groups: [
                    { id: "g1", nameEn: "Hai Chau", nameVi: "Hải Châu" },
                    { id: "g2", nameEn: "Only English", nameVi: null },
                ],
                present: 3,
                absent: null,
            },
        ];
        expect(summaryRows(data, "vi")[0].groups).toEqual([
            "Hải Châu",
            "Only English",
        ]);
        expect(summaryRows(data, "en")[0]).toEqual({
            personId: "p1",
            name: "Fake A",
            groups: ["Hai Chau", "Only English"],
            present: 3,
            absent: null,
        });
    });

    it("offers this year back to the year before the start date, at most two years back", () => {
        expect(yearChoices("2026-12-15", "2027-01-01")).toEqual([2027, 2026]);
        expect(yearChoices("2028-03-01", "2027-01-01")).toEqual([
            2028, 2027, 2026,
        ]);
        expect(yearChoices("2031-03-01", "2027-01-01")).toEqual([
            2031, 2030, 2029,
        ]);
    });

    it("writes the header, the Sunday totals and one row per person", () => {
        const sheet = summarySheet(
            [
                {
                    personId: "p1",
                    name: "Fake A",
                    groups: ["G1", "G2"],
                    present: 4,
                    absent: 1,
                },
                {
                    personId: "p2",
                    name: "Fake B",
                    groups: [],
                    present: null,
                    absent: null,
                },
            ],
            {
                church: "Church",
                title: "Sunday, 2027",
                exportedAt: "at",
                exportedBy: "by",
            },
            {
                name: "Name",
                groups: "Groups",
                present: "Present",
                absent: "Absent",
                none: "None",
                services: "Services",
                headCount: "Head count",
                newcomers: "Newcomers",
            },
            { services: 50, headCount: 4000, newcomers: 12 },
        );
        const values = sheet.map((row) =>
            row.map((c) =>
                c && typeof c === "object" && "value" in c ? c.value : c,
            ),
        );
        expect(values.slice(0, 4)).toEqual([
            ["Church"],
            ["Sunday, 2027"],
            ["at"],
            ["by"],
        ]);
        expect(values).toContainEqual(["Services", 50]);
        expect(values).toContainEqual(["Name", "Groups", "Present", "Absent"]);
        expect(values).toContainEqual(["Fake A", "G1, G2", 4, 1]);
        expect(values).toContainEqual(["Fake B", "", "-", "-"]);
    });
});
