import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, MapPin } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
    publicEventBySlug,
    upcomingPublicEventSlugs,
} from "@/lib/events/public";
import { formatEventTime } from "@/lib/events/time";
import { localeAlternates } from "@/lib/site";
import { RegistrationForm } from "./RegistrationForm";

/**
 * An event added after the build renders on its first visit, waiting for its data rather
 * than showing a placeholder, so an unknown address answers 404 (005 plan S2). This only
 * turns off the dev-time instant check, like [...rest]; built pages stay static.
 */
export const instant = false;

/**
 * Upcoming events are built ahead (005 plan D14, S2). Cache Components needs at least one
 * value: with no upcoming event, one placeholder that renders the not-found page. Other
 * events (added later, or past) render on their first visit and are kept.
 */
export async function generateStaticParams() {
    const slugs = await upcomingPublicEventSlugs();
    return (slugs.length ? slugs : ["no-event"]).map((slug) => ({ slug }));
}

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/events/[slug]">): Promise<Metadata> {
    const { locale, slug } = await params;
    const event = await publicEventBySlug(slug, locale);
    if (!event) return {};
    return {
        title: event.title,
        description: event.description?.slice(0, 160) ?? undefined,
        alternates: localeAlternates(`/events/${slug}`, locale as Locale),
    };
}

/** 005 US4, plan D14: one public event and its sign-up form. Static, like the list. */
export default async function EventPage({
    params,
}: PageProps<"/[locale]/events/[slug]">) {
    const { locale, slug } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("PublicEvents");
    const event = await publicEventBySlug(slug, locale);
    if (!event) notFound();

    return (
        <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
            <Link
                href="/events"
                className="text-heading self-start font-medium underline underline-offset-4"
            >
                {t("allEvents")}
            </Link>
            <header className="flex flex-col gap-4">
                <h1 className="font-heading text-heading text-3xl font-semibold">
                    {event.title}
                </h1>
                <dl className="flex flex-col gap-1.5 text-lg">
                    <div className="flex items-start gap-2">
                        <dt>
                            <CalendarDays
                                aria-hidden
                                className="text-gold-text mt-1 size-5"
                            />
                            <span className="sr-only">{t("when")}</span>
                        </dt>
                        <dd>
                            {formatEventTime(event.startsAt, locale)}
                            {event.endsAt &&
                                ` – ${formatEventTime(event.endsAt, locale)}`}
                        </dd>
                    </div>
                    {event.location && (
                        <div className="flex items-start gap-2">
                            <dt>
                                <MapPin
                                    aria-hidden
                                    className="text-gold-text mt-1 size-5"
                                />
                                <span className="sr-only">{t("where")}</span>
                            </dt>
                            <dd>{event.location}</dd>
                        </div>
                    )}
                </dl>
            </header>

            {event.description && (
                <p className="whitespace-pre-line">{event.description}</p>
            )}

            <section
                aria-labelledby="register"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-5 border p-5 md:p-6"
            >
                <h2
                    id="register"
                    className="font-heading text-heading text-2xl font-semibold"
                >
                    {t("registerTitle")}
                </h2>
                {event.cancelled ? (
                    <p>{t("cancelled")}</p>
                ) : event.over ? (
                    <p>{t("over")}</p>
                ) : !event.registrationEnabled ? (
                    <p>{t("noRegistration")}</p>
                ) : event.registrationOpen ? (
                    <RegistrationForm
                        eventId={event.id}
                        questions={event.questions}
                    />
                ) : (
                    <p>{t("closed")}</p>
                )}
            </section>
        </article>
    );
}
