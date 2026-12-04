import { describe, expect, it } from "vitest";
import { userEditSchema } from "@/lib/validation/user-edit";

const valid = {
    fullName: "  Fake Person ",
    positionCode: "leader",
    responsibilityCodes: ["media"],
    titleIds: ["0b6f7a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b"],
};

describe("userEditSchema", () => {
    it("accepts a valid edit and trims the name", () => {
        const r = userEditSchema.safeParse(valid);
        expect(r.success && r.data.fullName).toBe("Fake Person");
    });

    it("does not carry email or language (they belong to the user)", () => {
        const r = userEditSchema.safeParse({
            ...valid,
            email: "x@vision-fake.test",
            locale: "vi",
        });
        expect(r.success && Object.keys(r.data).sort()).toEqual([
            "fullName",
            "positionCode",
            "responsibilityCodes",
            "titleIds",
        ]);
    });

    it.each([
        [{ fullName: "  " }, "nameRequired"],
        [{ fullName: "x".repeat(121) }, "nameTooLong"],
        [{ positionCode: "" }, "positionRequired"],
    ])("refuses %o with %s", (patch, message) => {
        const r = userEditSchema.safeParse({ ...valid, ...patch });
        expect(r.success).toBe(false);
        expect(r.error?.issues[0].message).toBe(message);
    });

    it("refuses title ids that are not UUIDs", () => {
        expect(
            userEditSchema.safeParse({ ...valid, titleIds: ["deacon"] })
                .success,
        ).toBe(false);
    });
});
