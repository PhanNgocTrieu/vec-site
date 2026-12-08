import { describe, expect, it } from "vitest";
import {
    emptyPerson,
    personColumns,
    personSchema,
    todayIso,
    type PersonInput,
} from "@/lib/validation/person";

const valid = (over: Partial<PersonInput> = {}): PersonInput => ({
    ...emptyPerson(),
    fullName: "Fake Person",
    faith: "believer",
    ...over,
});

/** The error keys the form would show, by field. */
function errors(input: PersonInput) {
    const result = personSchema.safeParse(input);
    if (result.success) return {};
    return Object.fromEntries(
        result.error.issues.map((i) => [i.path.join("."), i.message]),
    );
}

describe("personSchema (004 T009)", () => {
    it("needs only the full name and faith", () => {
        expect(errors(valid())).toEqual({});
        expect(errors(emptyPerson())).toEqual({
            fullName: "fullNameRequired",
            faith: "faithRequired",
        });
        expect(errors(valid({ fullName: "  A " }))).toEqual({
            fullName: "fullNameRequired",
        });
    });

    it("checks phone and email only when given", () => {
        expect(errors(valid({ phone: "+84 900 000 001" }))).toEqual({});
        expect(errors(valid({ phone: "0900.000.009" }))).toEqual({});
        expect(errors(valid({ phone: "12345" }))).toEqual({
            phone: "phoneInvalid",
        });
        expect(errors(valid({ phone: "call me" }))).toEqual({
            phone: "phoneInvalid",
        });
        expect(errors(valid({ email: "a@vision-fake.test" }))).toEqual({});
        expect(errors(valid({ email: "not-an-email" }))).toEqual({
            email: "emailInvalid",
        });
    });

    it("refuses impossible and future birth dates", () => {
        expect(errors(valid({ birthDate: "1985-05-17" }))).toEqual({});
        for (const birthDate of ["2023-02-30", "1899-12-31", "2999-01-01"])
            expect(errors(valid({ birthDate }))).toEqual({
                birthDate: "birthDateInvalid",
            });
    });

    it("needs a past date for the milestone only when leaving", () => {
        const future = "2999-01-01";
        // Active: the milestone fields are ignored.
        expect(errors(valid({ milestoneOn: future }))).toEqual({});
        expect(
            errors(valid({ activity: "moved_away", milestoneOn: future })),
        ).toEqual({ milestoneOn: "milestoneDateInvalid" });
        expect(
            errors(
                valid({
                    activity: "deceased",
                    addMilestone: false,
                    milestoneOn: "",
                }),
            ),
        ).toEqual({});
        expect(
            errors(valid({ activity: "moved_away", milestoneOn: todayIso() })),
        ).toEqual({});
    });

    it("trims text and stores empty fields as null", () => {
        const v = personSchema.parse(
            valid({ fullName: "  Fake Person ", otherName: " ", gender: "" }),
        );
        expect(personColumns(v)).toMatchObject({
            full_name: "Fake Person",
            other_name: null,
            gender: null,
            birth_date: null,
            phone: null,
            email: null,
            faith: "believer",
            activity: "active",
        });
    });

    it("gives today in Vietnam time", () => {
        // 2026-12-07 18:30 UTC is already 2026-12-08 in Vietnam (UTC+7).
        expect(todayIso(new Date("2026-12-07T18:30:00Z"))).toBe("2026-12-08");
    });
});
