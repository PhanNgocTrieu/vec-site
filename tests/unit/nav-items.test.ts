import { describe, expect, it } from "vitest";
import {
    currentNavHref,
    NAV_ITEMS,
    navSections,
    sectionOf,
    visibleNavItems,
} from "@/components/admin/nav-items";
import { parseOpenSections } from "@/components/admin/nav-state";
import type { Permission } from "@/lib/auth/permissions";

const keys = (has: (p: Permission) => boolean) =>
    visibleNavItems(has).map((i) => i.key);
const only = (...held: Permission[]) => {
    const set = new Set<Permission>(held);
    return (p: Permission) => set.has(p);
};

describe("admin menu", () => {
    it("shows only the dashboard and the personal pages without permissions", () => {
        expect(keys(() => false)).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
        ]);
    });

    it("keeps the agreed order: top, management, attendance, finance, self, system (004 US13, 005 D18, 006 D21)", () => {
        expect(
            visibleNavItems(() => true, ["small_group", "ministry"], {
                leadsGroup: true,
            }).map((i) => i.key),
        ).toEqual([
            "dashboard",
            "orgChart",
            "memberChanges",
            "people",
            "cellGroups",
            "departments",
            "attendance",
            "sundayService",
            "attendanceSummary",
            "newcomers",
            "events",
            "plans",
            "financeOverview",
            "offeringCounts",
            "ledger",
            "expenseRequests",
            "financeReports",
            "accountingPeriods",
            "financeSettings",
            "account",
            "myMilestones",
            "myCellGroups",
            "myDepartments",
            "titles",
            "users",
            "milestoneTypes",
            "attendanceSettings",
            "auditLog",
            "styleGuide",
        ]);
    });

    it("shows Take attendance to group leads and deputies, and to the Secretary for Sunday rolls (005 D5, D19)", () => {
        expect(
            keys(only("newcomers.view", "attendance.view_all")),
        ).not.toContain("attendance");
        expect(
            visibleNavItems(() => false, [], { leadsGroup: true }).map(
                (i) => i.key,
            ),
        ).toContain("attendance");
        expect(keys(only("attendance.record_sunday"))).toContain("attendance");
    });

    it("shows Yearly totals to whoever reads attendance: leads, Core Team, the leadership (005 T010)", () => {
        expect(keys(only("newcomers.view"))).not.toContain("attendanceSummary");
        expect(
            visibleNavItems(() => false, [], { leadsGroup: true }).map(
                (i) => i.key,
            ),
        ).toContain("attendanceSummary");
        expect(keys(only("attendance.view_reporting"))).toContain(
            "attendanceSummary",
        );
        expect(keys(only("attendance.view_all"))).toContain(
            "attendanceSummary",
        );
    });

    it("shows Events to whoever manages events: the Secretary, Media, group leads (005 T011, D16)", () => {
        expect(keys(only("newcomers.view"))).not.toContain("events");
        expect(keys(only("events.manage_all"))).toContain("events");
        expect(keys(only("events.manage_public"))).toContain("events");
        expect(
            visibleNavItems(() => false, [], { leadsGroup: true }).map(
                (i) => i.key,
            ),
        ).toContain("events");
    });

    it("gives the Secretary the Sunday service and newcomers, the System admin the start date (005 D18)", () => {
        expect(
            keys(only("attendance.record_sunday", "newcomers.view")),
        ).toEqual(expect.arrayContaining(["sundayService", "newcomers"]));
        expect(keys(only("newcomers.view"))).not.toContain("sundayService");
        expect(keys(only("attendance.configure"))).toContain(
            "attendanceSettings",
        );
    });

    it("groups the entries by section and drops empty sections", () => {
        expect(
            navSections(visibleNavItems(() => false)).map((s) => s.section),
        ).toEqual(["top", "church", "self"]);
        expect(
            navSections(visibleNavItems(only("users.manage"))).map((s) => [
                s.section,
                s.items.map((i) => i.key),
            ]),
        ).toEqual([
            ["top", ["dashboard"]],
            ["church", ["plans"]],
            ["self", ["account", "myMilestones"]],
            ["system", ["users", "styleGuide"]],
        ]);
    });

    it("puts the two group lists under Serving, in Church (010 US7)", () => {
        const items = visibleNavItems(only("groups.view"));
        const serving = items.filter((i) => i.group === "serving");
        expect(serving.map((i) => [i.key, i.href, i.section])).toEqual([
            ["cellGroups", "/admin/cell-groups", "church"],
            ["departments", "/admin/departments", "church"],
        ]);
    });

    it("folds Management and Attendance & events into Church (010 US7)", () => {
        expect(new Set(NAV_ITEMS.map((i) => i.section))).toEqual(
            new Set(["top", "church", "finance", "self", "system"]),
        );
        expect(
            NAV_ITEMS.filter((i) => i.group === "attendance").map((i) => [
                i.key,
                i.section,
            ]),
        ).toEqual([
            ["attendance", "church"],
            ["sundayService", "church"],
            ["attendanceSummary", "church"],
            ["newcomers", "church"],
            ["events", "church"],
        ]);
    });

    it("shows Members to anyone with one of the people permissions (004)", () => {
        expect(keys(only("members.view"))).toEqual([
            "dashboard",
            "people",
            "plans",
            "account",
            "myMilestones",
        ]);
        // Group leads and deputies use "My groups" instead (004 T021, plan D18).
        expect(keys(only("members.view_led"))).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
        ]);
        expect(keys(only("members.lookup"))).toEqual([
            "dashboard",
            "people",
            "plans",
            "account",
            "myMilestones",
        ]);
    });

    it("shows the group lists to group viewers and managers (004 T012, T030)", () => {
        for (const permission of ["groups.view", "groups.manage"] as const) {
            expect(keys(only(permission)), permission).toEqual([
                "dashboard",
                "cellGroups",
                "departments",
                "plans",
                "account",
                "myMilestones",
            ]);
        }
    });

    it("shows the org chart to org chart viewers (004 T013)", () => {
        expect(keys(only("org_chart.view"))).toEqual([
            "dashboard",
            "orgChart",
            "plans",
            "account",
            "myMilestones",
        ]);
        expect(keys(only("org_chart.manage"))).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
        ]);
    });

    it("shows milestone types to configuration managers only, under System (004 T019)", () => {
        expect(keys(only("milestone_types.manage"))).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
            "milestoneTypes",
        ]);
        expect(keys(only("members.manage"))).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
        ]);
    });

    it("shows My cell groups and My departments by the user's own groups (004 T031)", () => {
        // Not a permission: the kinds of group the user leads, deputizes or supervises.
        expect(keys(only("my_groups.access"))).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
        ]);
        expect(
            visibleNavItems(() => false, ["small_group"]).map((i) => i.key),
        ).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
            "myCellGroups",
        ]);
        expect(
            visibleNavItems(() => false, ["ministry", "ministry"]).map(
                (i) => i.key,
            ),
        ).toEqual([
            "dashboard",
            "plans",
            "account",
            "myMilestones",
            "myDepartments",
        ]);
    });

    it("shows change requests to reviewers only (004 T024)", () => {
        expect(keys(only("member_changes.review"))).toEqual([
            "dashboard",
            "memberChanges",
            "plans",
            "account",
            "myMilestones",
        ]);
        expect(keys(only("members.manage"))).not.toContain("memberChanges");
    });

    it("shows Plans to every admin user, under Ministries in Church (009 plan D14)", () => {
        expect(keys(() => false)).toContain("plans");
        expect(NAV_ITEMS.find((i) => i.key === "plans")).toMatchObject({
            href: "/admin/plans",
            section: "church",
            group: "ministries",
        });
    });

    it("shows everything with every permission, without the permission codes", () => {
        const items = visibleNavItems(() => true, ["small_group", "ministry"], {
            leadsGroup: true,
        });
        expect(items).toHaveLength(NAV_ITEMS.length);
        expect(items.every((i) => !("permission" in i))).toBe(true);
    });

    it("links only inside the admin area", () => {
        for (const { href } of NAV_ITEMS) {
            expect(href === "/admin" || href.startsWith("/admin/")).toBe(true);
        }
    });
});

describe("currentNavHref", () => {
    const items = NAV_ITEMS.map(({ href }) => ({ href }));

    it("marks one entry on a finance page, not also Finance overview", () => {
        expect(currentNavHref("/admin/finance/requests", items)).toBe(
            "/admin/finance/requests",
        );
        expect(currentNavHref("/admin/finance/requests/abc", items)).toBe(
            "/admin/finance/requests",
        );
        expect(currentNavHref("/admin/finance", items)).toBe("/admin/finance");
    });

    it("falls back to the closest entry for pages without their own", () => {
        expect(currentNavHref("/admin/finance/somewhere-new", items)).toBe(
            "/admin/finance",
        );
    });

    it("marks the dashboard only on itself", () => {
        expect(currentNavHref("/admin", items)).toBe("/admin");
        expect(currentNavHref("/admin/nothing-here", items)).toBeNull();
    });

    it("does not match a link that is only a prefix of a word", () => {
        expect(
            currentNavHref("/admin/financeX", [{ href: "/admin/finance" }]),
        ).toBeNull();
    });
});

describe("sectionOf (010 US7)", () => {
    const items = NAV_ITEMS;

    it("gives the section of the entry marked as current", () => {
        expect(sectionOf("/admin", items)).toBe("top");
        expect(sectionOf("/admin/people/abc", items)).toBe("church");
        expect(sectionOf("/admin/attendance/summary", items)).toBe("church");
        expect(sectionOf("/admin/finance/requests/abc", items)).toBe("finance");
        expect(sectionOf("/admin/settings/attendance", items)).toBe("system");
    });

    it("is null for a page with no entry", () => {
        expect(sectionOf("/admin/nothing-here", items)).toBeNull();
    });
});

describe("parseOpenSections (010 US7)", () => {
    it("keeps known foldable sections only", () => {
        expect(parseOpenSections('["church","finance"]')).toEqual(
            new Set(["church", "finance"]),
        );
        expect(parseOpenSections('["top","nope","system"]')).toEqual(
            new Set(["system"]),
        );
    });

    it("ignores nothing stored, bad JSON and other shapes", () => {
        expect(parseOpenSections(null)).toEqual(new Set());
        expect(parseOpenSections("{")).toEqual(new Set());
        expect(parseOpenSections('{"church":true}')).toEqual(new Set());
    });
});
