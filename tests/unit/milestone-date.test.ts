import { describe, expect, it } from "vitest";
import {
    formatMilestoneDate,
    milestoneDate,
    milestoneParts,
} from "@/lib/members/milestone-date";
import { milestoneSchema } from "@/lib/validation/milestone";

describe("milestone dates (004 T010)", () => {
    it("shows a date only as precisely as it is known", () => {
        expect(formatMilestoneDate("2015-01-01", "year")).toBe("2015");
        expect(formatMilestoneDate("2015-03-01", "month")).toBe("03/2015");
        expect(formatMilestoneDate("2015-03-17", "day")).toBe("17/03/2015");
    });

    it("stores a partial date as the first day of its year or month", () => {
        expect(milestoneDate({ year: 2015 })).toEqual({
            occurredOn: "2015-01-01",
            precision: "year",
        });
        expect(milestoneDate({ year: 2015, month: 3 })).toEqual({
            occurredOn: "2015-03-01",
            precision: "month",
        });
        expect(milestoneDate({ year: 2015, month: 3, day: 17 })).toEqual({
            occurredOn: "2015-03-17",
            precision: "day",
        });
    });

    it("refuses dates that do not exist", () => {
        expect(milestoneDate({ year: 2023, month: 2, day: 29 })).toBeNull();
        expect(milestoneDate({ year: 2024, month: 2, day: 29 })).not.toBeNull();
        expect(milestoneDate({ year: 2015, month: 13 })).toBeNull();
        expect(milestoneDate({ year: 2015, day: 5 })).toBeNull();
        expect(milestoneDate({ year: 1899 })).toBeNull();
    });

    it("gives back the parts to fill the edit form", () => {
        expect(milestoneParts("2015-03-01", "month")).toEqual({
            year: 2015,
            month: 3,
            day: null,
        });
        expect(milestoneParts("2015-01-01", "year")).toEqual({
            year: 2015,
            month: null,
            day: null,
        });
    });
});

describe("milestoneSchema", () => {
    const input = { typeCode: "baptized", month: "", day: "", note: "" };

    it("needs a type and a year", () => {
        const result = milestoneSchema.safeParse({
            ...input,
            typeCode: "",
            year: "",
        });
        expect(result.success).toBe(false);
        expect(result.error?.issues.map((i) => i.message).sort()).toEqual([
            "typeRequired",
            "yearRequired",
        ]);
    });

    it("turns the parts into a stored date", () => {
        expect(
            milestoneSchema.parse({ ...input, year: "2010", month: "6" }),
        ).toEqual({
            typeCode: "baptized",
            note: "",
            occurredOn: "2010-06-01",
            precision: "month",
        });
    });

    it("refuses impossible and future dates", () => {
        const message = (v: Record<string, string>) =>
            milestoneSchema.safeParse({ ...input, ...v }).error?.issues[0]
                ?.message;
        expect(message({ year: "2023", month: "2", day: "30" })).toBe(
            "dateInvalid",
        );
        expect(message({ year: "2999" })).toBe("dateFuture");
        expect(message({ year: "15" })).toBe("dateInvalid");
    });
});
