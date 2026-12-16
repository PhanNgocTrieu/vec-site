import type { Permission } from "@/lib/auth/permissions";
import type { GroupKind } from "@/lib/validation/group";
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
    | "attendance"
    | "sundayService"
    | "attendanceSummary"
    | "events"
    | "newcomers"
    | "plans"
    | "financeOverview"
    | "offeringCounts"
    | "ledger"
    | "expenseRequests"
    | "financeReports"
    | "accountingPeriods"
    | "financeSettings"
    | "account"
    | "myMilestones"
    | "myCellGroups"
    | "myDepartments"
    | "titles"
    | "users"
    | "milestoneTypes"
    | "attendanceSettings"
    | "auditLog"
    | "styleGuide";

/**
 * Menu sections (004 US13, plan D27; 010 US7, plan D16). `top` has no heading and is
 * always open; the others fold. Church holds the former Management and Attendance &
 * events sections (010 US7), Finance comes next (006 plan D21). Ministries (009) is a
 * group inside Church, not a section of its own (009 plan D14).
 */
export const NAV_SECTIONS = [
    "top",
    "church",
    "finance",
    "self",
    "system",
] as const;
export type NavSection = (typeof NAV_SECTIONS)[number];

/**
 * Entries shown together under a label inside a section: Serving (the two group lists),
 * Attendance & events (005) and Ministries (009), all in Church (010 US7, 009 plan D14).
 */
export type NavGroup = "serving" | "attendance" | "ministries";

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
    /** Shown only to users with at least one group of this kind (PIC or Care, D30). */
    myGroupKind?: GroupKind;
    /**
     * Shown only to users who lead or are deputy of a group (005 plan D5), or who hold
     * `leadsGroupOr` (the Secretary takes Sunday rolls, D19).
     */
    leadsGroup?: true;
    leadsGroupOr?: Permission | readonly Permission[];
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
        section: "church",
        permission: "member_changes.review",
    },
    // Households open from the Members page (plan D27).
    {
        key: "people",
        href: "/admin/people",
        section: "church",
        permission: PEOPLE_PAGE_PERMISSIONS,
    },
    {
        key: "cellGroups",
        href: "/admin/cell-groups",
        section: "church",
        group: "serving",
        permission: GROUP_PAGE_PERMISSIONS,
    },
    {
        key: "departments",
        href: "/admin/departments",
        section: "church",
        group: "serving",
        permission: GROUP_PAGE_PERMISSIONS,
    },
    // Attendance and events (005 plan D18), a group inside Church (010 US7). Taking attendance needs no permission code:
    // the lead or deputy of a group takes its roll (D5).
    {
        key: "attendance",
        href: "/admin/attendance",
        section: "church",
        group: "attendance",
        leadsGroup: true,
        leadsGroupOr: "attendance.record_sunday",
    },
    {
        key: "sundayService",
        href: "/admin/attendance/sunday",
        section: "church",
        group: "attendance",
        permission: "attendance.record_sunday",
    },
    {
        key: "attendanceSummary",
        href: "/admin/attendance/summary",
        section: "church",
        group: "attendance",
        leadsGroup: true,
        leadsGroupOr: ["attendance.view_all", "attendance.view_reporting"],
    },
    {
        key: "newcomers",
        href: "/admin/newcomers",
        section: "church",
        group: "attendance",
        permission: "newcomers.view",
    },
    {
        key: "events",
        href: "/admin/events",
        section: "church",
        group: "attendance",
        leadsGroup: true,
        leadsGroupOr: ["events.manage_all", "events.manage_public"],
    },
    // Ministries (009 plan D14): every admin user may open Plans; each sees the plans of
    // the groups they edit and those with a task of theirs (D3, D4).
    {
        key: "plans",
        href: "/admin/plans",
        section: "church",
        group: "ministries",
    },
    // Finance (006 plan D21). The overview is the totals level every admin user sees; its
    // count is the finance work waiting for this user (pending_finance_work_count()).
    {
        key: "financeOverview",
        href: "/admin/finance",
        section: "finance",
        permission: "finance.summary",
    },
    {
        key: "offeringCounts",
        href: "/admin/finance/counts",
        section: "finance",
        permission: ["offering_counts.enter", "finance.view"],
    },
    {
        key: "ledger",
        href: "/admin/finance/ledger",
        section: "finance",
        permission: "finance.view",
    },
    // Every admin user may ask (006 US7); reviewers and finance viewers see them all.
    {
        key: "expenseRequests",
        href: "/admin/finance/requests",
        section: "finance",
        permission: [
            "expense_requests.create",
            "expense_requests.review",
            "finance.view",
        ],
    },
    {
        key: "financeReports",
        href: "/admin/finance/reports",
        section: "finance",
        permission: "finance.view",
    },
    {
        key: "accountingPeriods",
        href: "/admin/finance/periods",
        section: "finance",
        permission: "finance.view",
    },
    {
        key: "financeSettings",
        href: "/admin/finance/settings",
        section: "finance",
        permission: ["finance.manage_funds", "finance.manage_categories"],
    },
    { key: "account", href: "/admin/account", section: "self" },
    // Every user's own milestones, read only (004 US4 v1.5, plan D32).
    { key: "myMilestones", href: "/admin/my-milestones", section: "self" },
    // Groups the user serves in (PIC) or supervises (Care) (004 US10 v1.5, plan D30).
    {
        key: "myCellGroups",
        href: "/admin/my-cell-groups",
        section: "self",
        myGroupKind: "small_group",
    },
    {
        key: "myDepartments",
        href: "/admin/my-departments",
        section: "self",
        myGroupKind: "ministry",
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
        key: "attendanceSettings",
        href: "/admin/settings/attendance",
        section: "system",
        permission: "attendance.configure",
    },
    {
        key: "auditLog",
        href: "/admin/audit-log",
        section: "system",
        permission: "audit.view",
    },
    // 010 US6: only the System admin holds users.manage (plan D13).
    {
        key: "styleGuide",
        href: "/admin/style-guide",
        section: "system",
        permission: "users.manage",
    },
];

/**
 * The menu entries this user may see, in display order. `myGroupKinds`: the kinds of
 * group the user has in My cell groups / My departments (my_group_overview()).
 * `leadsGroup`: the user is lead or deputy of a group (takes its attendance, 005).
 */
export function visibleNavItems(
    has: (permission: Permission) => boolean,
    myGroupKinds: readonly GroupKind[] = [],
    { leadsGroup = false }: { leadsGroup?: boolean } = {},
): NavItem[] {
    return NAV_ITEMS.filter(
        (i) =>
            (!i.myGroupKind || myGroupKinds.includes(i.myGroupKind)) &&
            (!i.leadsGroup ||
                leadsGroup ||
                (i.leadsGroupOr !== undefined &&
                    (typeof i.leadsGroupOr === "string"
                        ? has(i.leadsGroupOr)
                        : i.leadsGroupOr.some(has)))) &&
            (!i.permission ||
                (typeof i.permission === "string"
                    ? has(i.permission)
                    : i.permission.some(has))),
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

/**
 * The entry to mark as the current page: the one whose link is the page itself or the
 * longest one the page sits under, so /admin/finance/requests marks Expense requests and
 * not also Finance overview (/admin/finance). The dashboard (/admin) only on itself.
 */
export function currentNavHref(
    pathname: string,
    items: readonly Pick<NavItem, "href">[],
): string | null {
    let best: string | null = null;
    for (const { href } of items) {
        const matches =
            href === "/admin"
                ? pathname === href
                : pathname === href || pathname.startsWith(`${href}/`);
        if (matches && (best === null || href.length > best.length))
            best = href;
    }
    return best;
}

/**
 * The section of the entry marked as the current page (currentNavHref), so the menu can
 * open it (010 US7, plan D16). Null when no entry matches.
 */
export function sectionOf(
    pathname: string,
    items: readonly Pick<NavItem, "href" | "section">[],
): NavSection | null {
    const href = currentNavHref(pathname, items);
    return items.find((i) => i.href === href)?.section ?? null;
}
