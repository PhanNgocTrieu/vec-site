import { LogOut } from "lucide-react";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { signOut } from "@/app/(admin)/admin/actions";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { avatarSrc } from "@/lib/users/avatar";
import { SidebarToggle } from "./AdminShell";
import { THEME_COOKIE } from "./nav-state";
import { ThemeToggle } from "./ThemeToggle";
import { MobileNav } from "./MobileNav";
import type { NavItem } from "./nav-items";
import { SidebarFooter } from "./SidebarFooter";

/**
 * Top bar of the admin shell: sidebar toggle from lg
 * (010 US7), menu button below lg, the
 * signed-in person (opens their personal information) and sign-out. The language switch
 * is at the bottom of the sidebar and drawer (SidebarFooter).
 */
export async function AdminHeader({
    userId,
    fullName,
    avatarPath,
    items,
}: {
    userId: string;
    fullName: string;
    avatarPath: string | null;
    items: NavItem[];
}) {
    const t = await getTranslations("Admin");
    const dark = (await cookies()).get(THEME_COOKIE)?.value === "dark";

    return (
        <header
            data-print="hide"
            className="bg-canvas border-line flex h-16 items-center gap-2 border-b px-2 md:px-8"
        >
            <SidebarToggle />
            <MobileNav
                items={items}
                footer={
                    <SidebarFooter
                        user={{ id: userId, fullName, avatarPath }}
                    />
                }
            />
            <div className="flex min-w-0 flex-1">
                <Link
                    href="/admin/account"
                    className="hover:bg-surface-muted focus-visible:ring-ring flex min-h-11 min-w-0 items-center gap-2 rounded-md px-1 font-medium outline-none focus-visible:ring-2 sm:gap-3 sm:px-2"
                >
                    <InitialsAvatar
                        id={userId}
                        name={fullName}
                        src={avatarSrc(avatarPath)}
                    />
                    <span className="line-clamp-2 text-sm leading-tight sm:text-base">
                        {fullName}
                    </span>
                    <span className="sr-only">{t("accountLink")}</span>
                </Link>
            </div>
            <ThemeToggle initialDark={dark} />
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
