"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { AdminNav } from "./AdminNav";
import type { NavItem } from "./nav-items";

/** The menu as a drawer, on screens narrower than the sidebar breakpoint (lg, 010 D10). */
export function MobileNav({
    items,
    footer,
}: {
    items: NavItem[];
    footer: ReactNode;
}) {
    const t = useTranslations("Admin");
    const [open, setOpen] = useState(false);

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden">
                    <Menu aria-hidden />
                    <span className="sr-only">{t("openMenu")}</span>
                </Button>
            </SheetTrigger>
            <SheetContent
                side="left"
                closeLabel={t("closeMenu")}
                className="bg-sidebar text-sidebar-foreground border-sidebar-border flex w-72 flex-col overflow-y-auto p-4"
            >
                <SheetTitle className="sr-only">{t("nav.label")}</SheetTitle>
                <SheetDescription className="sr-only">
                    {t("menuDescription")}
                </SheetDescription>
                <Logo tone="dark" withName size={32} className="mb-4" />
                <AdminNav items={items} onNavigate={() => setOpen(false)} />
                {footer}
            </SheetContent>
        </Sheet>
    );
}
