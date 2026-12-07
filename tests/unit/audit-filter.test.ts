import { describe, expect, it } from "vitest";
import {
    auditQuery,
    changedFields,
    hasAuditFilters,
    parseAuditFilters,
    startOfDay,
    startOfNextDay,
} from "@/lib/audit/filter";

const known = {
    actors: ["aaaaaaaa-0000-4000-8000-000000000009"],
    tables: ["public.profiles", "public.titles"],
};

describe("parseAuditFilters", () => {
    it("keeps known values", () => {
        expect(
            parseAuditFilters(
                {
                    actor: known.actors[0],
                    action: "update",
                    table: "public.titles",
                    from: "2026-12-01",
                    to: "2026-12-04",
                    before: "120",
                },
                known,
            ),
        ).toEqual({
            actor: known.actors[0],
            action: "update",
            table: "public.titles",
            from: "2026-12-01",
            to: "2026-12-04",
            before: 120,
        });
    });

    it("drops unknown or malformed values", () => {
        expect(
            parseAuditFilters(
                {
                    actor: "someone",
                    action: "truncate",
                    table: "auth.users",
                    from: "2026-02-30",
                    to: "yesterday",
                    before: "-3",
                },
                known,
            ),
        ).toEqual({});
        expect(parseAuditFilters({ before: "1.5" }, known)).toEqual({});
    });

    it("accepts the erase action (004)", () => {
        expect(parseAuditFilters({ action: "erase" }, known)).toEqual({
            action: "erase",
        });
    });

    it("takes the first of repeated values", () => {
        expect(
            parseAuditFilters({ action: ["delete", "insert"] }, known),
        ).toEqual({
            action: "delete",
        });
    });
});

describe("days in Vietnam time", () => {
    it("starts and ends a day at midnight +07:00", () => {
        expect(startOfDay("2026-12-04")).toBe("2026-12-04T00:00:00+07:00");
        expect(startOfNextDay("2026-12-04")).toBe("2026-12-05T00:00:00+07:00");
        expect(startOfNextDay("2026-12-31")).toBe("2027-01-01T00:00:00+07:00");
        expect(startOfNextDay("2028-02-28")).toBe("2028-02-29T00:00:00+07:00");
    });
});

describe("auditQuery", () => {
    it("writes the filters and paging", () => {
        expect(auditQuery({ action: "update" }, { before: 40 })).toBe(
            "?action=update&before=40",
        );
        expect(auditQuery({ before: 40 }, { before: undefined })).toBe("");
        expect(hasAuditFilters({ before: 40 })).toBe(false);
        expect(hasAuditFilters({ table: "public.titles" })).toBe(true);
    });
});

describe("changedFields", () => {
    it("shows only what an update changed, without timestamps", () => {
        expect(
            changedFields(
                { id: 1, full_name: "A", locale: "en", updated_at: "x" },
                { id: 1, full_name: "B", locale: "en", updated_at: "y" },
            ),
        ).toEqual([{ field: "full_name", before: "A", after: "B" }]);
    });

    it("shows every field of an insert or a delete", () => {
        expect(changedFields(null, { user_id: "u", code: "media" })).toEqual([
            { field: "user_id", before: null, after: "u" },
            { field: "code", before: null, after: "media" },
        ]);
        expect(changedFields({ code: "x" }, null)).toEqual([
            { field: "code", before: "x", after: null },
        ]);
    });
});
