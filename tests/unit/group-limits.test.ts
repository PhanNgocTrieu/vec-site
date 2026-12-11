import { describe, expect, it } from "vitest";
import { groupLimitNames, parseGroupLimit } from "@/lib/members/group-limits";

const detail = JSON.stringify([
    { nameEn: "Son Tra group (fake)", nameVi: "Nhóm Sơn Trà (giả)" },
]);

describe("parseGroupLimit", () => {
    it("reads each of the three limits with the groups in the way", () => {
        expect(
            parseGroupLimit({
                code: "P0001",
                message: "group_limit_small_group",
                details: detail,
            }),
        ).toEqual({
            rule: "smallGroup",
            groups: [
                {
                    nameEn: "Son Tra group (fake)",
                    nameVi: "Nhóm Sơn Trà (giả)",
                },
            ],
        });
        expect(
            parseGroupLimit({
                code: "P0001",
                message: "group_limit_ministry",
                details: "[]",
            })?.rule,
        ).toBe("ministry");
        expect(
            parseGroupLimit({
                code: "P0001",
                message: "group_limit_ministry_lead",
                details: null,
            }),
        ).toEqual({ rule: "ministryLead", groups: [] });
    });

    it("ignores other errors", () => {
        expect(parseGroupLimit(null)).toBeNull();
        expect(
            parseGroupLimit({ code: "42501", message: "group_limit_ministry" }),
        ).toBeNull();
        expect(
            parseGroupLimit({ code: "P0001", message: "something else" }),
        ).toBeNull();
    });

    it("survives a detail that is not the expected JSON", () => {
        expect(
            parseGroupLimit({
                code: "P0001",
                message: "group_limit_ministry",
                details: "not json",
            })?.groups,
        ).toEqual([]);
        expect(
            parseGroupLimit({
                code: "P0001",
                message: "group_limit_ministry",
                details: '[{"nameEn": 1}, null, "x"]',
            })?.groups,
        ).toEqual([{ nameEn: null, nameVi: null }]);
    });
});

describe("groupLimitNames", () => {
    const groups = [
        { nameEn: "Media Team", nameVi: "Ban Truyền Thông" },
        { nameEn: "Worship Team", nameVi: null },
    ];

    it("uses the reader's language and falls back to the other", () => {
        expect(groupLimitNames(groups, "vi")).toBe(
            "Ban Truyền Thông, Worship Team",
        );
        expect(groupLimitNames(groups, "en")).toBe("Media Team, Worship Team");
    });

    it("skips groups with no name", () => {
        expect(groupLimitNames([{ nameEn: null, nameVi: null }], "en")).toBe(
            "",
        );
    });
});
