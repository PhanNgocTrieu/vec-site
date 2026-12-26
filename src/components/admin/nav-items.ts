import type { Permission } from "@/lib/auth/permissions";

export type NavKey =
    | "dashboard"
    | "people"
    | "leaders"
    | "orgChart"
    | "finance"
    | "departments"
    | "plans"
    | "sermons"
    | "cellGroups"
    | "posts"
    | "ministries"
    | "resources"
    | "home"
    | "about"
    | "visit"
    | "contact"
    | "events"
    | "calendar"
    | "documents"
    | "expenseRequests"
    | "roles"
    | "functionsDepartments"
    | "documentTypes"
    | "planCategories"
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
    // Events and weekly meeting times by month, view only (3.3).
    {
        key: "calendar",
        href: "/admin/calendar",
        section: "top",
        permission: ["plans.view", "groups.view"],
    },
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
    // Drawn from the leader team, departments and cell groups (owner, 2026-12-26).
    {
        key: "orgChart",
        href: "/admin/org-chart",
        section: "management",
        permission: "members.view",
    },
    // One entry for all of finance; its pages (overview, ledger, reports, settings) are
    // tabs inside, see finance/layout.tsx.
    {
        key: "finance",
        href: "/admin/finance",
        section: "management",
        permission: "finance.view",
    },
    {
        key: "departments",
        href: "/admin/departments",
        section: "management",
        permission: "groups.view",
    },
    {
        key: "plans",
        href: "/admin/plans",
        section: "management",
        permission: "plans.view",
    },
    {
        key: "sermons",
        href: "/admin/sermons",
        section: "management",
        permission: "sermons.view",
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
    // The public pages and events (3.3, decisions 43-46): same permissions as above.
    {
        key: "home",
        href: "/admin/pages/home",
        section: "operation",
        permission: "admin.access",
    },
    {
        key: "about",
        href: "/admin/pages/about",
        section: "operation",
        permission: "admin.access",
    },
    {
        key: "visit",
        href: "/admin/pages/visit",
        section: "operation",
        permission: "admin.access",
    },
    {
        key: "contact",
        href: "/admin/pages/contact",
        section: "operation",
        permission: "admin.access",
    },
    {
        key: "events",
        href: "/admin/events",
        section: "operation",
        permission: "admin.access",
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
    // The types documents are filed under (3.5, decision 33); documents.view reads.
    {
        key: "documentTypes",
        href: "/admin/functions/document-types",
        section: "functions",
        permission: "documents.view",
    },
    // The kinds of plan (3.5, decision 35); plans.view reads, plans.manage edits.
    {
        key: "planCategories",
        href: "/admin/functions/plan-categories",
        section: "functions",
        permission: "plans.view",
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
 * longest one the page sits under, so /admin/invoices/new marks Invoice and
 * not the dashboard. The dashboard (/admin) only on itself.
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
