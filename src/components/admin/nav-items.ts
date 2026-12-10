import type { Permission } from "@/lib/auth/permissions";
import {
    GROUP_PAGE_PERMISSIONS,
    PEOPLE_PAGE_PERMISSIONS,
} from "@/lib/members/access";

export type NavKey =
    | "dashboard"
    | "orgChart"
    | "memberChanges"
    | "people"
    | "cellGroups"
    | "departments"
    | "account"
    | "myGroups"
    | "titles"
    | "users"
    | "milestoneTypes"
    | "auditLog";

/**
 * Menu sections (004 US13, plan D27). `top` has no heading. The Ministries section comes
 * with feature 009.
 */
export const NAV_SECTIONS = ["top", "management", "self", "system"] as const;
export type NavSection = (typeof NAV_SECTIONS)[number];

/** Entries shown together under a label inside a section (Serving: the two group lists). */
export type NavGroup = "serving";

/** `count`: a number shown next to the entry (requests waiting for this user). */
export type NavItem = {
    key: NavKey;
    href: string;
    section: NavSection;
    group?: NavGroup;
    count?: number;
};

/**
 * Admin menu, in display order. Each entry names the permission it needs, or a list of
 * which any one is enough (none: every active user).
 * Hiding an entry is only for convenience: each page checks the permission itself.
 * Later features add their entries here.
 */
export const NAV_ITEMS: readonly (NavItem & {
    permission?: Permission | readonly Permission[];
})[] = [
    { key: "dashboard", href: "/admin", section: "top" },
    {
        key: "orgChart",
        href: "/admin/org-chart",
        section: "top",
        permission: "org_chart.view",
    },
    // Member change requests waiting for approval (004 US11, plan D20).
    {
        key: "memberChanges",
        href: "/admin/member-changes",
        section: "management",
        permission: "member_changes.review",
    },
    // Households open from the Members page (plan D27).
    {
        key: "people",
        href: "/admin/people",
        section: "management",
        permission: PEOPLE_PAGE_PERMISSIONS,
    },
    {
        key: "cellGroups",
        href: "/admin/cell-groups",
        section: "management",
        group: "serving",
        permission: GROUP_PAGE_PERMISSIONS,
    },
    {
        key: "departments",
        href: "/admin/departments",
        section: "management",
        group: "serving",
        permission: GROUP_PAGE_PERMISSIONS,
    },
    { key: "account", href: "/admin/account", section: "self" },
    // Groups the user leads or deputizes (004 US10, plan D18).
    {
        key: "myGroups",
        href: "/admin/my-groups",
        section: "self",
        permission: "my_groups.access",
    },
    {
        key: "titles",
        href: "/admin/titles",
        section: "system",
        permission: "titles.manage",
    },
    {
        key: "users",
        href: "/admin/users",
        section: "system",
        permission: "users.manage",
    },
    {
        key: "milestoneTypes",
        href: "/admin/settings/milestone-types",
        section: "system",
        permission: "milestone_types.manage",
    },
    {
        key: "auditLog",
        href: "/admin/audit-log",
        section: "system",
        permission: "audit.view",
    },
];

/** The menu entries this user may see, in display order. */
export function visibleNavItems(
    has: (permission: Permission) => boolean,
): NavItem[] {
    return NAV_ITEMS.filter(
        (i) =>
            !i.permission ||
            (typeof i.permission === "string"
                ? has(i.permission)
                : i.permission.some(has)),
    ).map(({ key, href, section, group }) => ({ key, href, section, group }));
}

/** Visible entries by section; a section with no entry left is dropped. */
export function navSections(
    items: NavItem[],
): { section: NavSection; items: NavItem[] }[] {
    return NAV_SECTIONS.map((section) => ({
        section,
        items: items.filter((i) => i.section === section),
    })).filter((s) => s.items.length > 0);
}
