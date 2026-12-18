import { UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { setAdminLocale } from "@/app/(admin)/admin/actions";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/**
 * Bottom of the sidebar and of the phone drawer (spec 3.7): the User icon opens
 * Personal information, and the vi/en switch beside it changes the admin language
 * (saved on the profile). Each language button submits the form on its own, so it works
 * without JavaScript.
 */
export async function SidebarFooter() {
    const t = await getTranslations("Admin");
    const tAccount = await getTranslations("Account");
    const locale = await getLocale();

    return (
        <div className="border-sidebar-border mt-auto flex items-center justify-between gap-2 border-t px-1 pt-4">
            <Link
                href="/admin/account"
                className="hover:bg-sidebar-accent focus-visible:ring-sidebar-ring flex min-h-11 min-w-0 items-center gap-2 rounded-md px-2 text-sm font-medium outline-none focus-visible:ring-2"
            >
                <UserRound className="size-5 shrink-0" aria-hidden />
                <span className="leading-tight">{tAccount("title")}</span>
            </Link>
            <form action={setAdminLocale}>
                <div
                    role="group"
                    aria-label={t("language")}
                    className="border-sidebar-border flex rounded-md border p-0.5"
                >
                    {routing.locales.map((code) => (
                        <button
                            key={code}
                            type="submit"
                            name="locale"
                            value={code}
                            aria-pressed={code === locale}
                            lang={code}
                            className={cn(
                                "focus-visible:ring-sidebar-ring min-h-10 min-w-10 rounded px-2 text-xs font-semibold uppercase outline-none focus-visible:ring-2",
                                code === locale
                                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                                    : "hover:bg-sidebar-accent",
                            )}
                        >
                            <span aria-hidden>{code}</span>
                            <span className="sr-only">
                                {t(`languages.${code}`)}
                            </span>
                        </button>
                    ))}
                </div>
            </form>
        </div>
    );
}
