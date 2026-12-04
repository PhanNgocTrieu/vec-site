import { describe, expect, it } from "vitest";
import { inviteSchema } from "@/lib/validation/invite";

const valid = {
    fullName: "  New Person ",
    email: "  New.Person@Vision-Fake.TEST ",
    locale: "vi",
    positionCode: "leader",
    titleIds: ["0b7c2c1e-2f4a-4c55-9a6e-3d3f0f3f8a11"],
    responsibilityCodes: ["media"],
};

describe("invite form schema", () => {
    it("trims the name and normalises the email", () => {
        const v = inviteSchema.parse(valid);
        expect(v.fullName).toBe("New Person");
        expect(v.email).toBe("new.person@vision-fake.test");
    });

    it.each([
        [{ fullName: " " }, "nameRequired"],
        [{ email: "not-an-email" }, "emailInvalid"],
        [{ positionCode: "" }, "positionRequired"],
    ])("refuses %j with %s", (change, key) => {
        const result = inviteSchema.safeParse({ ...valid, ...change });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0].message).toBe(key);
    });

    it("accepts no titles and no responsibilities", () => {
        expect(
            inviteSchema.safeParse({
                ...valid,
                titleIds: [],
                responsibilityCodes: [],
            }).success,
        ).toBe(true);
    });

    it("refuses a title that is not an id and an unknown language", () => {
        expect(
            inviteSchema.safeParse({ ...valid, titleIds: ["deacon"] }).success,
        ).toBe(false);
        expect(inviteSchema.safeParse({ ...valid, locale: "fr" }).success).toBe(
            false,
        );
    });
});
