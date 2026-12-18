"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, Suspense, use, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NavigationProgress } from "./NavigationProgress";
import { SIDEBAR_COOKIE, SIDEBAR_ID } from "./nav-state";

const ShellContext = createContext<{
    closed: boolean;
    toggle: () => void;
} | null>(null);

/**
 * Admin frame: the sidebar from lg up and the page beside it (010 plan D10). The
 * sidebar can be hidden to give the page the full width (010 US7, plan D17); the choice
 * is kept in a cookie the layout reads, so the page is drawn right from the start.
 */
export function AdminShell({
    initialClosed,
    sidebar,
    header,
    children,
}: {
    initialClosed: boolean;
    sidebar: ReactNode;
    header: ReactNode;
    children: ReactNode;
}) {
    const [closed, setClosed] = useState(initialClosed);
    const toggle = () => {
        const next = !closed;
        document.cookie = `${SIDEBAR_COOKIE}=${next ? "closed" : "open"}; path=/admin; max-age=31536000; samesite=lax`;
        setClosed(next);
    };

    return (
        <ShellContext value={{ closed, toggle }}>
            <Suspense fallback={null}>
                <NavigationProgress />
            </Suspense>
            <div
                className={cn(
                    "bg-canvas min-h-dvh",
                    !closed && "lg:grid lg:grid-cols-[16.25rem_1fr]",
                )}
            >
                {/* Below lg the same menu opens as a drawer (MobileNav). */}
                <aside
                    id={SIDEBAR_ID}
                    data-print="hide"
                    className={cn(
                        "bg-sidebar text-sidebar-foreground hidden flex-col gap-8 overflow-y-auto px-3 py-6 lg:sticky lg:top-0 lg:h-dvh",
                        !closed && "lg:flex",
                    )}
                >
                    {sidebar}
                </aside>
                <div className="flex min-w-0 flex-col">
                    {header}
                    {/* A new page (or its loading placeholder) fades in. */}
                    <main className="[&>*]:animate-in [&>*]:fade-in-0 [&>*]:animation-duration-200 mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 md:px-8 md:py-8">
                        {children}
                    </main>
                </div>
            </div>
        </ShellContext>
    );
}

/** Hides or shows the sidebar, from lg up (010 US7). */
export function SidebarToggle() {
    const t = useTranslations("Admin");
    const shell = use(ShellContext);
    if (!shell) return null;
    const Icon = shell.closed ? PanelLeftOpen : PanelLeftClose;
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            aria-expanded={!shell.closed}
            aria-controls={SIDEBAR_ID}
            onClick={shell.toggle}
        >
            <Icon aria-hidden />
            <span className="sr-only">
                {t(shell.closed ? "showSidebar" : "hideSidebar")}
            </span>
        </Button>
    );
}
