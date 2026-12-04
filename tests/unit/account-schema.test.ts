import { describe, expect, it } from "vitest";
import { accountSchema, FULL_NAME_MAX } from "@/lib/validation/account";

describe("account form schema", () => {
    it("trims the name", () => {
        expect(
            accountSchema.parse({ fullName: "  Test Person  ", locale: "vi" }),
        ).toEqual({ fullName: "Test Person", locale: "vi" });
    });

    it.each([
        ["", "nameRequired"],
        ["   ", "nameRequired"],
        ["x".repeat(FULL_NAME_MAX + 1), "nameTooLong"],
    ])("refuses the name %j with %s", (fullName, key) => {
        const result = accountSchema.safeParse({ fullName, locale: "en" });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0].message).toBe(key);
    });

    it("accepts only English and Vietnamese", () => {
        expect(
            accountSchema.safeParse({ fullName: "A", locale: "fr" }).success,
        ).toBe(false);
    });
});
