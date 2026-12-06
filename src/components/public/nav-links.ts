// Pages in the public menu (002 T003), in order. Paths without a locale prefix; the
// locale-aware Link adds "/vi" for Vietnamese.
export const PUBLIC_NAV = [
    { key: "home", href: "/" },
    { key: "about", href: "/about" },
    { key: "visit", href: "/visit" },
    { key: "give", href: "/give" },
    { key: "contact", href: "/contact" },
] as const;

export type PublicNavKey = (typeof PUBLIC_NAV)[number]["key"];

/** Whether a menu link is the page being shown (pathname without locale prefix). */
export function isCurrent(href: string, pathname: string): boolean {
    return href === "/"
        ? pathname === "/"
        : pathname === href || pathname.startsWith(`${href}/`);
}
