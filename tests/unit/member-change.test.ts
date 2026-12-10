import { describe, expect, it } from "vitest";
import {
    orderedChanges,
    personChangeValues,
} from "@/lib/validation/member-change";
import { emptyPerson, personSchema } from "@/lib/validation/person";

// 004 T034 (plan D31): the person form sent as a change request.
const values = (overrides: Partial<ReturnType<typeof emptyPerson>> = {}) =>
    personSchema.parse({
        ...emptyPerson(),
        fullName: "Fake Person",
        faith: "believer",
        ...overrides,
    });

describe("personChangeValues", () => {
    it("maps every form field to its column, empty text to null", () => {
        const v = personChangeValues(
            values({ phone: "0900 000 001", note: "" }),
            null,
            "2026-12-10",
        );
        expect(v).toEqual({
            full_name: "Fake Person",
            other_name: null,
            gender: null,
            birth_date: null,
            phone: "0900 000 001",
            email: null,
            address: null,
            faith: "believer",
            activity: "active",
            note: null,
            consent_on: "2026-12-10",
        });
    });

    it("keeps the consent date already recorded", () => {
        expect(
            personChangeValues(values(), "2026-01-10", "2026-12-10").consent_on,
        ).toBe("2026-01-10");
    });

    it("clears consent when the box is unticked", () => {
        expect(
            personChangeValues(
                values({ consent: false }),
                "2026-01-10",
                "2026-12-10",
            ).consent_on,
        ).toBeNull();
    });
});

describe("orderedChanges", () => {
    it("lists stored changes in display order and ignores unknown keys", () => {
        const changes = {
            household_id: { old: "a", new: null },
            phone: { old: null, new: "1" },
            new_household: { old: null, new: { name: "N", address: null } },
            profile_id: { old: null, new: "x" },
            full_name: { old: "A", new: "B" },
        };
        expect(orderedChanges(changes).map((c) => c.key)).toEqual([
            "full_name",
            "phone",
            "household_id",
            "new_household",
        ]);
    });

    it("returns nothing for something that is not an object", () => {
        expect(orderedChanges(null)).toEqual([]);
        expect(orderedChanges("x")).toEqual([]);
    });
});
