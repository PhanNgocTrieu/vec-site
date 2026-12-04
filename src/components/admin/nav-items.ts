import type { Permission } from "@/lib/auth/permissions";

export type NavKey = "dashboard" | "users" | "titles" | "auditLog" | "account";

export type NavItem = { key: NavKey; href: string };

/**
 * Admin menu. Each entry names the permission it needs (none: every active user).
 * Hiding an entry is only for convenience: each page checks the permission itself.
 * Later features add their entries here.
 */
export const NAV_ITEMS: readonly (NavItem & { permission?: Permission })[] = [
    { key: "dashboard", href: "/admin" },
    { key: "users", href: "/admin/users", permission: "users.manage" },
    { key: "titles", href: "/admin/titles", permission: "titles.manage" },
    { key: "auditLog", href: "/admin/audit-log", permission: "audit.view" },
    { key: "account", href: "/admin/account" },
];

/** The menu entries this user may see. */
export function visibleNavItems(
    has: (permission: Permission) => boolean,
): NavItem[] {
    return NAV_ITEMS.filter((i) => !i.permission || has(i.permission)).map(
        ({ key, href }) => ({ key, href }),
    );
}
