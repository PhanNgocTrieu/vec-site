import { NAV_SECTIONS, type NavSection } from "./nav-items";

/**
 * Menu state kept on this device (010 US7). Shared by the server layout (the sidebar
 * cookie, read before drawing so the shell does not jump, plan D17) and the client menu
 * (the open sections, in localStorage, plan D16).
 */

/** Cookie set to "closed" while the desktop sidebar is hidden. */
export const SIDEBAR_COOKIE = "vec_admin_sidebar";
export const SIDEBAR_ID = "admin-sidebar";

/** Cookie set to "dark" while the admin is in dark mode (read by the admin layout). */
export const THEME_COOKIE = "vec_admin_theme";

const OPEN_KEY = "vec.admin.nav.open";
const OPEN_EVENT = "vec-admin-nav-open";

/** The open sections stored as JSON; unknown names and bad JSON are ignored. */
export function parseOpenSections(value: string | null): Set<NavSection> {
    if (!value) return new Set();
    try {
        const parsed: unknown = JSON.parse(value);
        if (!Array.isArray(parsed)) return new Set();
        return new Set(
            NAV_SECTIONS.filter((s) => s !== "top" && parsed.includes(s)),
        );
    } catch {
        return new Set();
    }
}

export function subscribeOpenSections(onChange: () => void): () => void {
    window.addEventListener("storage", onChange);
    window.addEventListener(OPEN_EVENT, onChange);
    return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener(OPEN_EVENT, onChange);
    };
}

/** The stored value, or null when nothing was stored yet (and on the server). */
export function readOpenSections(): string | null {
    try {
        return window.localStorage.getItem(OPEN_KEY);
    } catch {
        // Storage blocked (private mode): the menu still works, it just forgets.
        return null;
    }
}

function writeOpenSections(sections: Set<NavSection>) {
    try {
        window.localStorage.setItem(OPEN_KEY, JSON.stringify([...sections]));
    } catch {
        // See readOpenSections.
    }
    window.dispatchEvent(new Event(OPEN_EVENT));
}

export function toggleSection(section: NavSection) {
    const open = parseOpenSections(readOpenSections());
    if (open.has(section)) open.delete(section);
    else open.add(section);
    writeOpenSections(open);
}

/** Opens the section of the page being shown; nothing to do when it is already open. */
export function openSection(section: NavSection) {
    const stored = readOpenSections();
    const open = parseOpenSections(stored);
    if (stored !== null && open.has(section)) return;
    open.add(section);
    writeOpenSections(open);
}
