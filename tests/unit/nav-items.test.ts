import { describe, expect, it } from "vitest";
import { NAV_ITEMS, visibleNavItems } from "@/components/admin/nav-items";

describe("admin menu", () => {
    it("shows only the dashboard and the account page without permissions", () => {
        expect(visibleNavItems(() => false).map((i) => i.key)).toEqual([
            "dashboard",
            "account",
        ]);
    });

    it("adds each entry when its permission is held", () => {
        const held = new Set(["users.manage", "audit.view"]);
        expect(visibleNavItems((p) => held.has(p)).map((i) => i.key)).toEqual([
            "dashboard",
            "users",
            "auditLog",
            "account",
        ]);
    });

    it("shows Members to anyone with one of the people permissions (004)", () => {
        for (const permission of ["members.view", "members.view_led"]) {
            expect(
                visibleNavItems((p) => p === permission).map((i) => i.key),
                permission,
            ).toEqual(
                permission === "members.view_led"
                    ? ["dashboard", "people", "households", "groups", "account"]
                    : ["dashboard", "people", "households", "account"],
            );
        }
        // The Treasurer's name lookup: no households.
        expect(
            visibleNavItems((p) => p === "members.lookup").map((i) => i.key),
        ).toEqual(["dashboard", "people", "account"]);
    });

    it("shows Groups to group viewers and managers (004 T012)", () => {
        for (const permission of ["groups.view", "groups.manage"]) {
            expect(
                visibleNavItems((p) => p === permission).map((i) => i.key),
                permission,
            ).toEqual(["dashboard", "groups", "account"]);
        }
    });

    it("shows the org chart to org chart viewers (004 T013)", () => {
        expect(
            visibleNavItems((p) => p === "org_chart.view").map((i) => i.key),
        ).toEqual(["dashboard", "orgChart", "account"]);
        expect(
            visibleNavItems((p) => p === "org_chart.manage").map((i) => i.key),
        ).toEqual(["dashboard", "account"]);
    });

    it("shows milestone types to configuration managers only (004 T019)", () => {
        expect(
            visibleNavItems((p) => p === "milestone_types.manage").map(
                (i) => i.key,
            ),
        ).toEqual(["dashboard", "milestoneTypes", "account"]);
        // Head Unit and Core Team Leader edit members but not the milestone list.
        expect(
            visibleNavItems((p) => p === "members.manage").map((i) => i.key),
        ).toEqual(["dashboard", "account"]);
    });

    it("shows everything with every permission, without the permission codes", () => {
        const items = visibleNavItems(() => true);
        expect(items).toHaveLength(NAV_ITEMS.length);
        expect(items.every((i) => !("permission" in i))).toBe(true);
    });

    it("links only inside the admin area", () => {
        for (const { href } of NAV_ITEMS) {
            expect(href === "/admin" || href.startsWith("/admin/")).toBe(true);
        }
    });
});
