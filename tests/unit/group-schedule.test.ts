import { describe, expect, it } from "vitest";
import { conflictsOf, hhmm, meetingOf } from "@/lib/members/group-schedule";
import { groupSchema, meetingColumns } from "@/lib/validation/group";

const base = {
    kind: "ministry" as const,
    nameEn: "Media Team",
    nameVi: "",
    description: "",
    meetingWeekday: "",
    meetingStart: "",
    meetingEnd: "",
};
const errorsOf = (input: typeof base) => {
    const r = groupSchema.safeParse(input);
    return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("department meeting time in the group form (plan D34)", () => {
    it("accepts no time, or a full one", () => {
        expect(errorsOf(base)).toEqual([]);
        expect(
            errorsOf({
                ...base,
                meetingWeekday: "6",
                meetingStart: "18:00",
                meetingEnd: "20:00",
            }),
        ).toEqual([]);
    });

    it("needs all three parts", () => {
        expect(
            errorsOf({ ...base, meetingWeekday: "6", meetingStart: "18:00" }),
        ).toEqual(["meetingIncomplete"]);
    });

    it("needs the end after the start", () => {
        expect(
            errorsOf({
                ...base,
                meetingWeekday: "6",
                meetingStart: "18:00",
                meetingEnd: "18:00",
            }),
        ).toEqual(["meetingEndBeforeStart"]);
    });

    it("refuses a malformed time or day", () => {
        expect(
            errorsOf({
                ...base,
                meetingWeekday: "6",
                meetingStart: "6pm",
                meetingEnd: "20:00",
            }),
        ).toContain("invalidTime");
        expect(
            groupSchema.safeParse({ ...base, meetingWeekday: "8" }).success,
        ).toBe(false);
    });

    it("ignores the fields for a cell group and stores no time", () => {
        const parsed = groupSchema.parse({
            ...base,
            kind: "small_group",
            meetingWeekday: "6",
            meetingStart: "18:00",
        });
        expect(meetingColumns(parsed)).toEqual({
            meeting_weekday: null,
            meeting_start: null,
            meeting_end: null,
        });
    });

    it("turns a department's time into columns", () => {
        const parsed = groupSchema.parse({
            ...base,
            meetingWeekday: "7",
            meetingStart: "09:30",
            meetingEnd: "11:00",
        });
        expect(meetingColumns(parsed)).toEqual({
            meeting_weekday: 7,
            meeting_start: "09:30",
            meeting_end: "11:00",
        });
    });
});

describe("meeting time from the database", () => {
    it("reads a full row and drops the seconds", () => {
        expect(hhmm("18:00:00")).toBe("18:00");
        expect(
            meetingOf({
                meeting_weekday: 6,
                meeting_start: "18:00:00",
                meeting_end: "20:00:00",
            }),
        ).toEqual({ weekday: 6, start: "18:00", end: "20:00" });
        expect(
            meetingOf({
                meeting_weekday: null,
                meeting_start: null,
                meeting_end: null,
            }),
        ).toBeNull();
    });

    it("lists conflicts with their names and times", () => {
        expect(
            conflictsOf([
                {
                    name_en: "Media Team",
                    name_vi: "Ban Truyền Thông",
                    meeting_weekday: 6,
                    meeting_start: "18:00:00",
                    meeting_end: "20:00:00",
                },
            ]),
        ).toEqual([
            {
                nameEn: "Media Team",
                nameVi: "Ban Truyền Thông",
                meeting: { weekday: 6, start: "18:00", end: "20:00" },
            },
        ]);
    });
});
