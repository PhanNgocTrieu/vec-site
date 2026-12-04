import { describe, expect, it } from "vitest";
import {
    filterUsers,
    hasFilters,
    parseUserFilters,
    type FilterableUser,
} from "@/lib/users/filter";

const known = {
    titles: ["t-deacon", "t-staff"],
    positions: ["deacon", "staff"],
    responsibilities: ["media", "offering_counter"],
};

function u(
    name: string,
    positionCode: string,
    status: string,
    titleIds: string[] = [],
    responsibilityCodes: string[] = [],
): FilterableUser & { name: string } {
    return { name, positionCode, status, titleIds, responsibilityCodes };
}

const users = [
    u("A", "deacon", "active", ["t-deacon"]),
    u("B", "deacon", "disabled"),
    u("C", "staff", "active", ["t-deacon", "t-staff"], ["media"]),
    u("D", "staff", "invited", [], ["media", "offering_counter"]),
];
const names = (list: { name: string }[]) => list.map((x) => x.name);

describe("parseUserFilters", () => {
    it("reads known values", () => {
        expect(
            parseUserFilters(
                {
                    title: "t-staff",
                    position: "deacon",
                    responsibility: "media",
                    status: "invited",
                },
                known,
            ),
        ).toEqual({
            title: "t-staff",
            position: "deacon",
            responsibility: "media",
            status: "invited",
        });
    });

    it("ignores unknown, repeated and empty values", () => {
        expect(
            parseUserFilters(
                {
                    title: "nope",
                    position: ["deacon", "staff"],
                    responsibility: "",
                    status: "banned",
                },
                known,
            ),
        ).toEqual({
            title: undefined,
            position: undefined,
            responsibility: undefined,
            status: undefined,
        });
    });
});

describe("filterUsers", () => {
    it("returns everyone without filters", () => {
        expect(names(filterUsers(users, {}))).toEqual(["A", "B", "C", "D"]);
        expect(hasFilters({})).toBe(false);
    });

    it.each([
        [{ title: "t-deacon" }, ["A", "C"]],
        [{ position: "deacon" }, ["A", "B"]],
        [{ responsibility: "media" }, ["C", "D"]],
        [{ status: "active" as const }, ["A", "C"]],
        [{ position: "staff", responsibility: "offering_counter" }, ["D"]],
        [{ position: "deacon", status: "invited" as const }, []],
    ])("%j → %j", (filters, expected) => {
        expect(names(filterUsers(users, filters))).toEqual(expected);
        expect(hasFilters(filters)).toBe(true);
    });
});
