"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { PublicNav } from "./PublicNav";

/** The main menu as a drawer on phones (hidden from md up, where the header shows it). */
export function MobileNav() {
    const t = useTranslations("PublicNav");
    const [open, setOpen] = useState(false);

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 md:hidden"
                >
                    <Menu aria-hidden />
                    <span className="sr-only">{t("openMenu")}</span>
                </Button>
            </SheetTrigger>
            <SheetContent
                side="right"
                closeLabel={t("closeMenu")}
                className="w-72 p-4"
            >
                <SheetTitle className="sr-only">{t("label")}</SheetTitle>
                <SheetDescription className="sr-only">
                    {t("menuDescription")}
                </SheetDescription>
                <Logo withName size={32} className="mb-4" />
                <PublicNav layout="list" onNavigate={() => setOpen(false)} />
            </SheetContent>
        </Sheet>
    );
}
