import { describe, expect, it } from "vitest";
import { titleCode } from "@/lib/titles/code";
import { titleSchema } from "@/lib/validation/title";

describe("titleCode", () => {
    it("makes a code from the English name", () => {
        expect(titleCode("Worship Leader", [])).toBe("worship_leader");
        expect(titleCode("  Elder (retired) ", [])).toBe("elder_retired");
        expect(titleCode("Trưởng đoàn", [])).toBe("truong_doan");
    });

    it("falls back when nothing is left", () => {
        expect(titleCode("123 !", [])).toBe("title");
    });

    it("adds a letter suffix when the code is taken", () => {
        expect(titleCode("Deacon", ["deacon"])).toBe("deacon_b");
        expect(titleCode("Deacon", ["deacon", "deacon_b"])).toBe("deacon_c");
    });

    it("always matches the database rule", () => {
        const taken = ["x"];
        for (let i = 0; i < 60; i++) taken.push(titleCode("X", taken));
        for (const code of taken) expect(code).toMatch(/^[a-z][a-z_]*$/);
        expect(new Set(taken).size).toBe(taken.length);
    });
});

describe("titleSchema", () => {
    const valid = {
        nameEn: " Elder ",
        nameVi: "Trưởng lão",
        abbreviationVi: "",
    };

    it("accepts and trims", () => {
        const r = titleSchema.safeParse(valid);
        expect(r.success && r.data.nameEn).toBe("Elder");
    });

    it.each([
        [{ nameEn: " " }, "nameEnRequired"],
        [{ nameVi: "" }, "nameViRequired"],
        [{ nameEn: "x".repeat(81) }, "nameTooLong"],
        [{ abbreviationVi: "x".repeat(21) }, "abbreviationTooLong"],
    ])("refuses %o with %s", (patch, message) => {
        const r = titleSchema.safeParse({ ...valid, ...patch });
        expect(r.error?.issues[0].message).toBe(message);
    });
});
