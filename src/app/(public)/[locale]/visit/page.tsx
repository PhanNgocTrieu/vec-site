import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ServiceTimes } from "@/components/public/ServiceTimes";
import { church } from "@/content/church";
import { isPlaceholder, placeholderFor } from "@/content/placeholder";
import type { Locale } from "@/i18n/routing";
import { mapsHref } from "@/lib/service-times";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/visit">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Visit" });
    return {
        title: t("title"),
        description: t("description"),
        alternates: localeAlternates("/visit", locale as Locale),
    };
}

/** 002 US3: when and where the church meets, how to get there, what to expect. */
export default async function VisitPage({
    params,
}: PageProps<"/[locale]/visit">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Visit");
    const hasAddress = !isPlaceholder(church.address);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6">
            <header className="flex flex-col gap-3">
                <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-lg">{t("intro")}</p>
            </header>

            <section aria-labelledby="services" className="flex flex-col gap-4">
                <h2
                    id="services"
                    className="font-heading text-brand-navy text-xl font-semibold"
                >
                    {t("servicesTitle")}
                </h2>
                <ServiceTimes variant="full" />
                {church.serviceTimes.length > 0 && (
                    <p className="text-muted-foreground text-sm">
                        {t("timeZoneNote")}
                    </p>
                )}
            </section>

            <section aria-labelledby="location" className="flex flex-col gap-3">
                <h2
                    id="location"
                    className="font-heading text-brand-navy text-xl font-semibold"
                >
                    {t("locationTitle")}
                </h2>
                <address className="not-italic">
                    {hasAddress ? church.address : placeholderFor(locale)}
                </address>
                {/* A map link only once the address is precise enough to find the place. */}
                {hasAddress && church.addressComplete && (
                    <a
                        href={mapsHref(church.address)}
                        rel="noopener"
                        className="text-brand-navy font-medium underline underline-offset-4"
                    >
                        {t("openMaps")}
                    </a>
                )}
            </section>

            <section
                aria-labelledby="first-visit"
                className="bg-muted flex flex-col gap-3 rounded-xl p-6"
            >
                <h2
                    id="first-visit"
                    className="font-heading text-brand-navy text-xl font-semibold"
                >
                    {t("firstVisitTitle")}
                </h2>
                <p className="whitespace-pre-line">{t("firstVisit")}</p>
            </section>
        </div>
    );
}
