import { describe, expect, it } from "vitest";
import {
    addDays,
    editState,
    isDay,
    isSunday,
    isoWeekday,
    sundayOnOrBefore,
    vietnamToday,
} from "@/lib/attendance/dates";

describe("attendance dates (005 plan D5)", () => {
    it("reads today in Vietnam time, not UTC", () => {
        // 2026-12-12 18:30 UTC is already 13 December 01:30 in Vietnam.
        expect(vietnamToday(new Date("2026-12-12T18:30:00Z"))).toBe(
            "2026-12-13",
        );
        expect(vietnamToday(new Date("2026-12-12T16:59:59Z"))).toBe(
            "2026-12-12",
        );
    });

    it("checks real calendar days", () => {
        expect(isDay("2026-12-13")).toBe(true);
        expect(isDay("2026-02-30")).toBe(false);
        expect(isDay("13/12/2026")).toBe(false);
        expect(isDay(undefined)).toBe(false);
    });

    it("finds weekdays and the Sunday on or before a day", () => {
        expect(isoWeekday("2026-12-13")).toBe(7);
        expect(isoWeekday("2026-12-14")).toBe(1);
        expect(isSunday("2026-12-13")).toBe(true);
        expect(sundayOnOrBefore("2026-12-13")).toBe("2026-12-13");
        expect(sundayOnOrBefore("2026-12-12")).toBe("2026-12-06");
        expect(sundayOnOrBefore("2027-01-01")).toBe("2026-12-27");
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    });

    it("opens a meeting for 7 days, from the start date, not ahead", () => {
        const today = "2026-12-13";
        const start = "2026-10-01";
        expect(editState(today, today, start)).toBe("open");
        expect(editState("2026-12-06", today, start)).toBe("open");
        expect(editState("2026-12-05", today, start)).toBe("tooOld");
        expect(editState("2026-12-14", today, start)).toBe("future");
        expect(editState("2026-12-10", today, "2026-12-11")).toBe(
            "beforeStart",
        );
    });
});
