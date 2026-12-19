import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { setAdminLocale } from "@/app/(admin)/admin/actions";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { routing } from "@/i18n/routing";
import { avatarSrc } from "@/lib/users/avatar";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

/**
 * Bottom of the sidebar and of the phone drawer (spec 3.7): the signed-in person, with
 * their photo (or initials) and the name they keep on Personal information (first set
 * by the invitation), opens Personal information; the vi/en switch beside it changes the
 * admin language (saved on the profile). Each language button submits the form on its
 * own, so it works without JavaScript.
 */
export async function SidebarFooter({
    user,
}: {
    user: { id: string; fullName: string; avatarPath: string | null };
}) {
    const t = await getTranslations("Admin");
    const locale = await getLocale();

    return (
        <div className="border-sidebar-border mt-auto flex flex-col gap-2 border-t px-1 pt-4">
            <div className="flex items-center justify-between gap-2">
                <Link
                    href="/admin/account"
                    className="hover:bg-sidebar-accent focus-visible:ring-sidebar-ring flex min-h-11 min-w-0 items-center gap-2 rounded-md px-2 text-sm font-medium outline-none focus-visible:ring-2"
                >
                    <InitialsAvatar
                        id={user.id}
                        name={user.fullName}
                        src={avatarSrc(user.avatarPath)}
                    />
                    <span className="line-clamp-2 leading-tight break-words">
                        {user.fullName}
                    </span>
                    <span className="sr-only">{t("accountLink")}</span>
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
            <p
                data-app-version
                className="text-sidebar-muted px-2 text-xs"
                title={t("versionTitle")}
            >
                {t("version", { version: APP_VERSION })}
            </p>
        </div>
    );
}
