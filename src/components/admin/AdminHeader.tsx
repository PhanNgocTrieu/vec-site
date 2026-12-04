import { LogOut } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { setAdminLocale, signOut } from "@/app/(admin)/admin/actions";
import { Button } from "@/components/ui/button";
import { MobileNav } from "./MobileNav";
import type { NavItem } from "./nav-items";

export async function AdminHeader({
    fullName,
    items,
}: {
    fullName: string;
    items: NavItem[];
}) {
    const t = await getTranslations("Admin");
    const locale = await getLocale();

    return (
        <header className="bg-background flex h-14 items-center gap-2 border-b px-2 md:px-6">
            <MobileNav items={items} />
            <p className="min-w-0 flex-1 truncate text-sm font-medium">
                {fullName}
            </p>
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
                    {t("signOut")}
                </Button>
            </form>
        </header>
    );
}
