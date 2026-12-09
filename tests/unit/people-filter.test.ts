import { describe, expect, it } from "vitest";
import { peoplePageMode } from "@/lib/members/access";
import {
    hasPeopleFilters,
    isIsoDate,
    pageCount,
    parsePeopleFilters,
    peopleHref,
    searchArgs,
} from "@/lib/members/filter";

const known = { groups: ["g1", "g2"] };

describe("people list filters", () => {
    it("reads every filter from the URL", () => {
        expect(
            parsePeopleFilters(
                {
                    q: "  nguyen van ",
                    faith: "believer",
                    activity: "all",
                    gender: "female",
                    group: "g2",
                    unconfirmed: "1",
                    baptizedFrom: "2009-01-01",
                    baptizedTo: "2016-12-31",
                    joinedFrom: "2017-01-01",
                    joinedTo: "2017-12-31",
                    page: "3",
                },
                known,
            ),
        ).toEqual({
            q: "nguyen van",
            faith: "believer",
            activity: "all",
            gender: "female",
            group: "g2",
            unconfirmed: true,
            baptizedFrom: "2009-01-01",
            baptizedTo: "2016-12-31",
            joinedFrom: "2017-01-01",
            joinedTo: "2017-12-31",
            page: 3,
        });
    });

    it("drops unknown or malformed values", () => {
        expect(
            parsePeopleFilters(
                {
                    q: "   ",
                    faith: "maybe",
                    activity: "gone",
                    gender: "x",
                    group: "not-mine",
                    unconfirmed: "yes",
                    baptizedFrom: "2023-02-30",
                    joinedTo: "01/02/2020",
                    page: "0",
                },
                known,
            ),
        ).toEqual({});
        expect(parsePeopleFilters({ page: "1.5" }, known)).toEqual({});
        expect(parsePeopleFilters({ page: "1" }, known)).toEqual({});
    });

    it("takes the first of repeated values and caps the search text", () => {
        expect(
            parsePeopleFilters({ faith: ["non_believer", "believer"] }, known),
        ).toEqual({ faith: "non_believer" });
        expect(
            parsePeopleFilters({ q: "a".repeat(300) }, known).q,
        ).toHaveLength(100);
    });

    it("knows when the list is narrowed (paging is not a filter)", () => {
        expect(hasPeopleFilters({})).toBe(false);
        expect(hasPeopleFilters({ page: 2 })).toBe(false);
        expect(hasPeopleFilters({ q: "an" })).toBe(true);
    });

    it("turns filters into search_people arguments", () => {
        expect(searchArgs({})).toMatchObject({
            include_inactive: false,
            unconfirmed: false,
            page: 1,
            page_size: 25,
        });
        expect(searchArgs({ activity: "all" })).toMatchObject({
            activity: undefined,
            include_inactive: true,
        });
        expect(searchArgs({ activity: "deceased", page: 2 })).toMatchObject({
            activity: "deceased",
            include_inactive: false,
            page: 2,
        });
    });

    it("builds list URLs, leaving out page 1", () => {
        expect(peopleHref({})).toBe("/admin/people");
        expect(peopleHref({ q: "nguyễn văn", page: 1 })).toBe(
            "/admin/people?q=nguy%E1%BB%85n+v%C4%83n",
        );
        expect(peopleHref({ unconfirmed: true, page: 2 })).toBe(
            "/admin/people?unconfirmed=1&page=2",
        );
    });

    it("counts pages of 25", () => {
        expect(pageCount(0)).toBe(1);
        expect(pageCount(25)).toBe(1);
        expect(pageCount(26)).toBe(2);
    });

    it("accepts only real calendar dates", () => {
        expect(isIsoDate("2024-02-29")).toBe(true);
        expect(isIsoDate("2023-02-29")).toBe(false);
        expect(isIsoDate("2024-2-1")).toBe(false);
        expect(isIsoDate(undefined)).toBe(false);
    });
});

describe("people page mode", () => {
    const only = (permission: string) => (p: string) => p === permission;
    it("shows the list to readers, the lookup to the Treasurer, nothing to group leads", () => {
        expect(peoplePageMode(only("members.view"))).toBe("list");
        // Group leads and deputies use "My groups" (004 T021, plan D18).
        expect(peoplePageMode(only("members.view_led"))).toBeNull();
        expect(peoplePageMode(only("members.lookup"))).toBe("lookup");
        expect(peoplePageMode(() => false)).toBeNull();
    });

    it("gives a Treasurer who is also a Leader the lookup", () => {
        expect(
            peoplePageMode(
                (p) => p === "members.lookup" || p === "members.view_led",
            ),
        ).toBe("lookup");
        expect(
            peoplePageMode(
                (p) => p === "members.lookup" || p === "members.view",
            ),
        ).toBe("list");
    });
});
