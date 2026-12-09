import type { Permission } from "@/lib/auth/permissions";
import {
    GROUP_PAGE_PERMISSIONS,
    HOUSEHOLD_PAGE_PERMISSIONS,
    PEOPLE_PAGE_PERMISSIONS,
} from "@/lib/members/access";

export type NavKey =
    | "dashboard"
    | "myGroups"
    | "people"
    | "memberChanges"
    | "households"
    | "groups"
    | "orgChart"
    | "users"
    | "titles"
    | "milestoneTypes"
    | "auditLog"
    | "account";

/** `count`: a number shown next to the entry (requests waiting for this user). */
export type NavItem = { key: NavKey; href: string; count?: number };

/**
 * Admin menu. Each entry names the permission it needs, or a list of which any one is
 * enough (none: every active user).
 * Hiding an entry is only for convenience: each page checks the permission itself.
 * Later features add their entries here.
 */
export const NAV_ITEMS: readonly (NavItem & {
    permission?: Permission | readonly Permission[];
})[] = [
    { key: "dashboard", href: "/admin" },
    // Groups the user leads or deputizes (004 US10, plan D18).
    {
        key: "myGroups",
        href: "/admin/my-groups",
        permission: "my_groups.access",
    },
    {
        key: "people",
        href: "/admin/people",
        permission: PEOPLE_PAGE_PERMISSIONS,
    },
    // Member change requests waiting for approval (004 US11, plan D20).
    {
        key: "memberChanges",
        href: "/admin/member-changes",
        permission: "member_changes.review",
    },
    {
        key: "households",
        href: "/admin/households",
        permission: HOUSEHOLD_PAGE_PERMISSIONS,
    },
    {
        key: "groups",
        href: "/admin/groups",
        permission: GROUP_PAGE_PERMISSIONS,
    },
    { key: "orgChart", href: "/admin/org-chart", permission: "org_chart.view" },
    { key: "users", href: "/admin/users", permission: "users.manage" },
    { key: "titles", href: "/admin/titles", permission: "titles.manage" },
    {
        key: "milestoneTypes",
        href: "/admin/settings/milestone-types",
        permission: "milestone_types.manage",
    },
    { key: "auditLog", href: "/admin/audit-log", permission: "audit.view" },
    { key: "account", href: "/admin/account" },
];

/** The menu entries this user may see. */
export function visibleNavItems(
    has: (permission: Permission) => boolean,
): NavItem[] {
    return NAV_ITEMS.filter(
        (i) =>
            !i.permission ||
            (typeof i.permission === "string"
                ? has(i.permission)
                : i.permission.some(has)),
    ).map(({ key, href }) => ({ key, href }));
}
