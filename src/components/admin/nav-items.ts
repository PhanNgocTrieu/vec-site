import type { Permission } from "@/lib/auth/permissions";

export type NavKey =
    | "dashboard"
    | "people"
    | "leaders"
    | "financeOverview"
    | "ledger"
    | "financeReports"
    | "financeSettings"
    | "departments"
    | "events"
    | "cellGroups"
    | "posts"
    | "ministries"
    | "resources"
    | "calendar"
    | "documents"
    | "expenseRequests"
    | "roles"
    | "functionsDepartments"
    | "users";

/**
 * Menu sections (spec-structure.md section 3). `top` (Dashboard) has no heading and is
 * always open; the others fold. A section with no entry for this user is not shown
 * (departments are added and deleted in Functions, cell groups from their list).
 */
export const NAV_SECTIONS = [
    "top",
    "management",
    "operation",
    "invoice",
    "functions",
    "settings",
] as const;
export type NavSection = (typeof NAV_SECTIONS)[number];

/** `count`: a number shown next to the entry (work waiting for this user). */
export type NavItem = {
    key: NavKey;
    href: string;
    section: NavSection;
    count?: number;
};

/**
 * Admin menu, in display order. Each entry names the permission it needs, or a list of
 * which any one is enough (none: every active user).
 * Hiding an entry is only for convenience: each page checks the permission itself.
 * The account page opens from the user area of the sidebar, not from the menu.
 */
export const NAV_ITEMS: readonly (NavItem & {
    permission?: Permission | readonly Permission[];
})[] = [
    { key: "dashboard", href: "/admin", section: "top" },
    {
        key: "people",
        href: "/admin/people",
        section: "management",
        permission: "members.view",
    },
    // Members appointed to a role (3.2); information, not permissions.
    {
        key: "leaders",
        href: "/admin/leaders",
        section: "management",
        permission: "members.view",
    },
    {
        key: "financeOverview",
        href: "/admin/finance",
        section: "management",
        permission: "finance.view",
    },
    {
        key: "ledger",
        href: "/admin/finance/ledger",
        section: "management",
        permission: "finance.view",
    },
    {
        key: "financeReports",
        href: "/admin/finance/reports",
        section: "management",
        permission: "finance.view",
    },
    {
        key: "financeSettings",
        href: "/admin/finance/settings",
        section: "management",
        permission: ["finance.manage_funds", "finance.manage_categories"],
    },
    {
        key: "departments",
        href: "/admin/departments",
        section: "management",
        permission: "groups.view",
    },
    {
        key: "events",
        href: "/admin/events",
        section: "management",
        permission: "events.view",
    },
    {
        key: "cellGroups",
        href: "/admin/cell-groups",
        section: "management",
        permission: "groups.view",
    },
    // Church documents and records, uploaded files (3.2).
    {
        key: "documents",
        href: "/admin/documents",
        section: "management",
        permission: "documents.view",
    },
    // Operation content for the public site (3.3, decision 22): every admin user reads,
    // content.manage writes.
    {
        key: "posts",
        href: "/admin/posts",
        section: "operation",
        permission: "admin.access",
    },
    {
        key: "ministries",
        href: "/admin/ministries",
        section: "operation",
        permission: "admin.access",
    },
    {
        key: "resources",
        href: "/admin/resources",
        section: "operation",
        permission: "admin.access",
    },
    // Events and weekly meeting times by month, view only (3.3).
    {
        key: "calendar",
        href: "/admin/calendar",
        section: "operation",
        permission: ["events.view", "groups.view"],
    },
    // Requests from departments and cell groups, approved by the leadership (3.4).
    {
        key: "expenseRequests",
        href: "/admin/invoices",
        section: "invoice",
        permission: ["expense_requests.create", "expense_requests.review"],
    },
    // The roles of the church (3.5); members.view reads.
    {
        key: "roles",
        href: "/admin/functions/roles",
        section: "functions",
        permission: "members.view",
    },
    // The church's departments: add, rename, delete (3.5); groups.view reads.
    {
        key: "functionsDepartments",
        href: "/admin/functions/departments",
        section: "functions",
        permission: "groups.view",
    },
    {
        key: "users",
        href: "/admin/users",
        section: "settings",
        permission: "users.manage",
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
    ).map(({ key, href, section }) => ({ key, href, section }));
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
 * longest one the page sits under, so /admin/finance/ledger marks Ledger and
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
 * open it. Null when no entry matches.
 */
export function sectionOf(
    pathname: string,
    items: readonly Pick<NavItem, "href" | "section">[],
): NavSection | null {
    const href = currentNavHref(pathname, items);
    return items.find((i) => i.href === href)?.section ?? null;
}
