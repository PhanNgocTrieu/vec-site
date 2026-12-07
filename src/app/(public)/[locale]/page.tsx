import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import { ServiceTimes } from "@/components/public/ServiceTimes";
import { Button } from "@/components/ui/button";
import { church } from "@/content/church";
import { isPlaceholder, placeholderFor } from "@/content/placeholder";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { churchJsonLd, jsonLdScript } from "@/lib/seo";
import { localeAlternates, publicPageUrl, SITE_URL } from "@/lib/site";

export async function generateMetadata({
    params,
}: PageProps<"/[locale]">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Public" });
    return {
        // The home page shows the church name alone, without the template.
        title: { absolute: t("churchName") },
        alternates: localeAlternates("/", locale as Locale),
    };
}

/** 002 US1: who the church is, when and where it meets, and where to go next. */
export default async function HomePage({ params }: PageProps<"/[locale]">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Public");
    const tHome = await getTranslations("Home");
    const address = isPlaceholder(church.address)
        ? placeholderFor(locale)
        : church.address;
    const jsonLd = churchJsonLd({
        church,
        name: t("churchName"),
        description: t("vision"),
        url: publicPageUrl("/", locale as Locale),
        logoUrl: new URL("/apple-icon", SITE_URL).toString(),
        isPlaceholder,
    });

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-12 sm:px-6 md:py-16">
            <script
                type="application/ld+json"
                // Built from our own content, with "<" escaped (jsonLdScript).
                dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
            />
            <section className="flex max-w-2xl flex-col items-start gap-6">
                <Logo size={72} />
                <h1 className="font-heading text-brand-navy text-3xl font-semibold md:text-4xl">
                    {t("churchName")}
                </h1>
                <p className="text-lg">{t("vision")}</p>
                <div className="flex flex-wrap gap-3">
                    <Button asChild size="lg" className="h-11 px-5">
                        <Link href="/visit">{tHome("ctaVisit")}</Link>
                    </Button>
                    <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="h-11 px-5"
                    >
                        <Link href="/contact">{tHome("ctaContact")}</Link>
                    </Button>
                    <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="h-11 px-5"
                    >
                        <Link href="/give">{tHome("ctaGive")}</Link>
                    </Button>
                </div>
            </section>

            <section
                aria-labelledby="home-services"
                className="bg-muted flex flex-col gap-3 rounded-xl p-6"
            >
                <h2
                    id="home-services"
                    className="font-heading text-brand-navy text-xl font-semibold"
                >
                    {tHome("servicesTitle")}
                </h2>
                <ServiceTimes variant="compact" />
                <p>{address}</p>
                <Link
                    href="/visit"
                    className="text-brand-navy font-medium underline underline-offset-4"
                >
                    {tHome("planVisit")}
                </Link>
            </section>
        </div>
    );
}
