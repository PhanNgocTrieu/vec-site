import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, MapPin } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { upcomingPublicEvents } from "@/lib/events/public";
import { formatEventTime } from "@/lib/events/time";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/events">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "PublicEvents" });
    return {
        title: t("title"),
        description: t("description"),
        alternates: localeAlternates("/events", locale as Locale),
    };
}

/**
 * 005 US4, plan D14: upcoming public events, at the minimum (003 makes it richer). Static:
 * the list is read in 'use cache' and refreshed when an event is saved in the admin.
 */
export default async function EventsPage({
    params,
}: PageProps<"/[locale]/events">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("PublicEvents");
    const events = await upcomingPublicEvents(locale);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6">
            <header className="flex flex-col gap-3">
                <h1 className="font-heading text-heading text-3xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-lg">{t("intro")}</p>
            </header>

            {events.length === 0 ? (
                <p className="bg-muted rounded-xl p-6">{t("empty")}</p>
            ) : (
                <ul className="flex flex-col gap-4">
                    {events.map((e) => (
                        <li
                            key={e.id}
                            data-event={e.slug}
                            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-5"
                        >
                            <h2 className="font-heading text-heading text-xl font-semibold">
                                {e.title}
                            </h2>
                            <dl className="flex flex-col gap-1.5">
                                <div className="flex items-start gap-2">
                                    <dt>
                                        <CalendarDays
                                            aria-hidden
                                            className="text-gold-text mt-0.5 size-5"
                                        />
                                        <span className="sr-only">
                                            {t("when")}
                                        </span>
                                    </dt>
                                    <dd>
                                        {formatEventTime(e.startsAt, locale)}
                                    </dd>
                                </div>
                                {e.location && (
                                    <div className="flex items-start gap-2">
                                        <dt>
                                            <MapPin
                                                aria-hidden
                                                className="text-gold-text mt-0.5 size-5"
                                            />
                                            <span className="sr-only">
                                                {t("where")}
                                            </span>
                                        </dt>
                                        <dd>{e.location}</dd>
                                    </div>
                                )}
                            </dl>
                            <Link
                                href={`/events/${e.slug}`}
                                className="text-heading self-start font-medium underline underline-offset-4"
                            >
                                {t("details")}
                                <span className="sr-only">: {e.title}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
