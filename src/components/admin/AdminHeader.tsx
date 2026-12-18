import { LogOut } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { setAdminLocale, signOut } from "@/app/(admin)/admin/actions";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { SidebarToggle } from "./AdminShell";
import { MobileNav } from "./MobileNav";
import type { NavItem } from "./nav-items";

/**
 * Top bar of the admin shell: sidebar toggle from lg
 * (010 US7), menu button below lg, the
 * signed-in person (opens their personal information), language switch and sign-out.
 */
export async function AdminHeader({
    userId,
    fullName,
    items,
}: {
    userId: string;
    fullName: string;
    items: NavItem[];
}) {
    const t = await getTranslations("Admin");
    const locale = await getLocale();

    return (
        <header
            data-print="hide"
            className="bg-canvas border-line flex h-16 items-center gap-2 border-b px-2 md:px-8"
        >
            <SidebarToggle />
            <MobileNav items={items} />
            <div className="flex min-w-0 flex-1">
                <Link
                    href="/admin/account"
                    className="hover:bg-surface-muted focus-visible:ring-ring flex min-h-11 min-w-0 items-center gap-2 rounded-md px-1 font-medium outline-none focus-visible:ring-2 sm:gap-3 sm:px-2"
                >
                    <InitialsAvatar id={userId} name={fullName} />
                    <span className="line-clamp-2 text-sm leading-tight sm:text-base">
                        {fullName}
                    </span>
                    <span className="sr-only">{t("accountLink")}</span>
                </Link>
            </div>
            <form action={setAdminLocale}>
                <input
                    type="hidden"
                    name="locale"
                    value={locale === "vi" ? "en" : "vi"}
                />
                <Button type="submit" variant="ghost" size="sm">
                    {t("switchLanguage")}
                </Button>
            </form>
            <form action={signOut}>
                <Button type="submit" variant="outline" size="sm">
                    <LogOut aria-hidden />
                    {/* Icon only on narrow screens, so the name has room. */}
                    <span className="sr-only sm:not-sr-only">
                        {t("signOut")}
                    </span>
                </Button>
            </form>
        </header>
    );
}
