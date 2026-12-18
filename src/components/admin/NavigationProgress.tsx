"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Thin bar across the top of the window while the next admin page loads. Purely visual:
 * the loading page (loading.tsx) announces "Loading" to screen readers. With reduced
 * motion it stays still instead of sliding.
 */
export function TopProgress() {
    return (
        <div
            aria-hidden="true"
            data-slot="top-progress"
            className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden"
        >
            <div className="bg-gold animate-top-progress h-full w-1/3 motion-reduce:w-full motion-reduce:animate-none" />
        </div>
    );
}

const urlOf = (pathname: string, search: string) =>
    search ? `${pathname}?${search}` : pathname;

/**
 * Shows TopProgress from the click on a link until the address changes, so every click
 * answers at once, also where no loading page is shown (a list to its detail page, for
 * example). Only clicks the Next.js router handles count: their default action is
 * prevented and they lead to another address of this site.
 */
export function NavigationProgress() {
    const pathname = usePathname();
    const search = useSearchParams().toString();
    const url = urlOf(pathname, search);
    // The address the click left from; the bar shows while it is still the current one.
    const [from, setFrom] = useState<string | null>(null);
    const [seen, setSeen] = useState(url);
    if (url !== seen) {
        setSeen(url);
        setFrom(null);
    }
    const active = from !== null && from === url;

    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            if (!e.defaultPrevented || e.button !== 0) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const link = (e.target as Element | null)?.closest?.("a[href]");
            if (!(link instanceof HTMLAnchorElement)) return;
            if (link.target && link.target !== "_self") return;
            if (link.hasAttribute("download")) return;
            const next = new URL(link.href, location.href);
            if (next.origin !== location.origin) return;
            const query = (q: string) => new URLSearchParams(q).toString();
            const here = urlOf(location.pathname, query(location.search));
            if (urlOf(next.pathname, query(next.search)) === here) return;
            setFrom(here);
        };
        // Bubble phase: React has already run the link's own handler by then.
        document.addEventListener("click", onClick);
        return () => document.removeEventListener("click", onClick);
    }, []);

    // Never stuck: a navigation that fails or is cancelled clears the bar after a while.
    useEffect(() => {
        if (!active) return;
        const id = setTimeout(() => setFrom(null), 15000);
        return () => clearTimeout(id);
    }, [active]);

    return active ? <TopProgress /> : null;
}
