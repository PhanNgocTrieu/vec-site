import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { church } from "@/content/church";
import { isPlaceholder, placeholderFor } from "@/content/placeholder";
import { Link } from "@/i18n/navigation";
import { serviceDate, sortServices, telHref } from "@/lib/service-times";

const NETWORKS = {
    facebook: "Facebook",
    youtube: "YouTube",
    zalo: "Zalo",
    instagram: "Instagram",
} as const;

/** Church facts from src/content/church.ts (002 T003); a placeholder shows until they are set. */
export async function PublicFooter() {
    const t = await getTranslations("Public");
    const format = await getFormatter();
    const services = sortServices(church.serviceTimes);
    const placeholder = placeholderFor(await getLocale());
    const text = (value: string) =>
        isPlaceholder(value) ? placeholder : value;

    return (
        <footer className="text-muted-foreground border-t text-sm">
            <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6 md:grid-cols-3">
                <div className="flex flex-col gap-1">
                    <p className="text-brand-navy font-medium">
                        {t("churchName")}
                    </p>
                    <p>{t("vision")}</p>
                    <address className="not-italic">
                        {text(church.address)}
                    </address>
                </div>

                <div className="flex flex-col gap-1">
                    <h2 className="text-brand-navy font-medium">
                        {t("footer.services")}
                    </h2>
                    {services.length === 0 ? (
                        <p>{t("footer.servicesSoon")}</p>
                    ) : (
                        <ul>
                            {services.map((s) => (
                                <li key={s.id}>
                                    {format.dateTime(serviceDate(s), {
                                        weekday: "long",
                                        hour: "numeric",
                                        minute: "2-digit",
                                    })}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="flex flex-col gap-1">
                    <h2 className="text-brand-navy font-medium">
                        {t("footer.contact")}
                    </h2>
                    <p>
                        {isPlaceholder(church.email) ? (
                            placeholder
                        ) : (
                            <a
                                href={`mailto:${church.email}`}
                                className="underline underline-offset-4"
                            >
                                {church.email}
                            </a>
                        )}
                    </p>
                    <p>
                        {isPlaceholder(church.phone) ? (
                            placeholder
                        ) : (
                            <a
                                href={telHref(church.phone)}
                                className="underline underline-offset-4"
                            >
                                {church.phone}
                            </a>
                        )}
                    </p>
                    {church.social.length > 0 && (
                        <ul
                            aria-label={t("footer.social")}
                            className="flex flex-wrap gap-3"
                        >
                            {church.social.map((s) => (
                                <li key={s.network}>
                                    <a
                                        href={s.url}
                                        rel="noopener"
                                        className="underline underline-offset-4"
                                    >
                                        {NETWORKS[s.network]}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                    <Link
                        href="/privacy"
                        className="text-brand-navy mt-2 font-medium underline underline-offset-4"
                    >
                        {t("footer.privacy")}
                    </Link>
                </div>
            </div>
        </footer>
    );
}
