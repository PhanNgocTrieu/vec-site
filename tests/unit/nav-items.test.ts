import { describe, expect, it } from "vitest";
import {
    NAV_ITEMS,
    navSections,
    visibleNavItems,
} from "@/components/admin/nav-items";
import type { Permission } from "@/lib/auth/permissions";

const keys = (has: (p: Permission) => boolean) =>
    visibleNavItems(has).map((i) => i.key);
const only = (...held: Permission[]) => {
    const set = new Set<Permission>(held);
    return (p: Permission) => set.has(p);
};

describe("admin menu", () => {
    it("shows only the dashboard and the account page without permissions", () => {
        expect(keys(() => false)).toEqual(["dashboard", "account"]);
    });

    it("keeps the agreed order: top, management, self, system (004 US13)", () => {
        expect(keys(() => true)).toEqual([
            "dashboard",
            "orgChart",
            "memberChanges",
            "people",
            "cellGroups",
            "departments",
            "account",
            "myGroups",
            "titles",
            "users",
            "milestoneTypes",
            "auditLog",
        ]);
    });

    it("groups the entries by section and drops empty sections", () => {
        expect(
            navSections(visibleNavItems(() => false)).map((s) => s.section),
        ).toEqual(["top", "self"]);
        expect(
            navSections(visibleNavItems(only("users.manage"))).map((s) => [
                s.section,
                s.items.map((i) => i.key),
            ]),
        ).toEqual([
            ["top", ["dashboard"]],
            ["self", ["account"]],
            ["system", ["users"]],
        ]);
    });

    it("puts the two group lists under Serving, in Management", () => {
        const items = visibleNavItems(only("groups.view"));
        const serving = items.filter((i) => i.group === "serving");
        expect(serving.map((i) => [i.key, i.href, i.section])).toEqual([
            ["cellGroups", "/admin/cell-groups", "management"],
            ["departments", "/admin/departments", "management"],
        ]);
    });

    it("shows Members to anyone with one of the people permissions (004)", () => {
        expect(keys(only("members.view"))).toEqual([
            "dashboard",
            "people",
            "account",
        ]);
        // Group leads and deputies use "My groups" instead (004 T021, plan D18).
        expect(keys(only("members.view_led"))).toEqual([
            "dashboard",
            "account",
        ]);
        expect(keys(only("members.lookup"))).toEqual([
            "dashboard",
            "people",
            "account",
        ]);
    });

    it("shows the group lists to group viewers and managers (004 T012, T030)", () => {
        for (const permission of ["groups.view", "groups.manage"] as const) {
            expect(keys(only(permission)), permission).toEqual([
                "dashboard",
                "cellGroups",
                "departments",
                "account",
            ]);
        }
    });

    it("shows the org chart to org chart viewers (004 T013)", () => {
        expect(keys(only("org_chart.view"))).toEqual([
            "dashboard",
            "orgChart",
            "account",
        ]);
        expect(keys(only("org_chart.manage"))).toEqual([
            "dashboard",
            "account",
        ]);
    });

    it("shows milestone types to configuration managers only, under System (004 T019)", () => {
        expect(keys(only("milestone_types.manage"))).toEqual([
            "dashboard",
            "account",
            "milestoneTypes",
        ]);
        expect(keys(only("members.manage"))).toEqual(["dashboard", "account"]);
    });

    it("shows My groups to group leads and deputies, under Self (004 T023)", () => {
        expect(keys(only("my_groups.access"))).toEqual([
            "dashboard",
            "account",
            "myGroups",
        ]);
    });

    it("shows change requests to reviewers only (004 T024)", () => {
        expect(keys(only("member_changes.review"))).toEqual([
            "dashboard",
            "memberChanges",
            "account",
        ]);
        expect(keys(only("members.manage"))).not.toContain("memberChanges");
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
