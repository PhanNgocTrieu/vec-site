"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { THEME_COOKIE } from "./nav-state";

/**
 * Light / dark mode of the admin (spec decision 41). The choice is kept in a cookie the
 * admin layout reads, and applied at once by toggling `dark` on <html>. The button says
 * what it will do ("Switch to dark mode").
 */
export function ThemeToggle({ initialDark }: { initialDark: boolean }) {
    const t = useTranslations("Admin.theme");
    const [dark, setDark] = useState(initialDark);
    const toggle = () => {
        const next = !dark;
        document.documentElement.classList.toggle("dark", next);
        document.cookie = `${THEME_COOKIE}=${next ? "dark" : "light"}; path=/admin; max-age=31536000; samesite=lax`;
        setDark(next);
    };
    const Icon = dark ? Sun : Moon;
    return (
        <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={toggle}
            aria-label={t(dark ? "toLight" : "toDark")}
            title={t(dark ? "toLight" : "toDark")}
        >
            <Icon aria-hidden />
        </Button>
    );
}
