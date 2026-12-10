import type { Metadata } from "next";
import { BookOpen, HandHeart, Mail, MapPin } from "lucide-react";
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

    const entries = [
        { key: "about", href: "/about", icon: BookOpen },
        { key: "visit", href: "/visit", icon: MapPin },
        { key: "give", href: "/give", icon: HandHeart },
        { key: "contact", href: "/contact", icon: Mail },
    ] as const;

    return (
        <div className="flex flex-col">
            <script
                type="application/ld+json"
                // Built from our own content, with "<" escaped (jsonLdScript).
                dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
            />

            {/* Hero (specs/ui-system/patterns.md, H): navy with the logo's cross as a
                faint pattern, no photo (010 plan D12). */}
            <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 md:pt-10">
                <section className="from-navy to-navy-strong text-surface relative isolate overflow-hidden rounded-3xl bg-linear-to-br">
                    <CrossPattern id="cross-hero" />
                    <div className="relative grid gap-8 px-6 py-12 md:grid-cols-[1fr_20rem] md:items-center md:px-12 md:py-16">
                        <div className="flex flex-col items-start gap-5">
                            <h1 className="font-heading text-4xl leading-tight font-semibold md:text-5xl">
                                {t("churchName")}
                            </h1>
                            <p className="text-surface/85 max-w-xl text-lg">
                                {tHome("heroInvite")}
                            </p>
                            <div className="flex flex-wrap gap-3">
                                <Button
                                    asChild
                                    size="lg"
                                    className="bg-gold-soft text-navy hover:bg-gold"
                                >
                                    <Link href="/visit">
                                        {tHome("ctaVisit")}
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    size="lg"
                                    variant="outline"
                                    className="border-surface/70 text-surface hover:bg-surface/10 hover:text-surface bg-transparent"
                                >
                                    <Link href="/contact">
                                        {tHome("ctaContact")}
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    size="lg"
                                    variant="outline"
                                    className="border-surface/70 text-surface hover:bg-surface/10 hover:text-surface bg-transparent"
                                >
                                    <Link href="/give">{tHome("ctaGive")}</Link>
                                </Button>
                            </div>
                        </div>

                        <section
                            aria-labelledby="home-services"
                            className="bg-surface text-ink flex flex-col gap-3 rounded-2xl p-6 shadow-lg"
                        >
                            <h2
                                id="home-services"
                                className="font-heading text-heading text-xl font-semibold"
                            >
                                {tHome("servicesTitle")}
                            </h2>
                            <ServiceTimes variant="compact" />
                            <p className="text-ink-muted">{address}</p>
                            <Link
                                href="/visit"
                                className="text-heading font-medium underline underline-offset-4"
                            >
                                {tHome("planVisit")}
                            </Link>
                        </section>
                    </div>
                </section>
            </div>

            <section
                aria-labelledby="home-welcome"
                data-reveal
                className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-4 py-16 text-center sm:px-6 md:py-24"
            >
                <Logo size={56} />
                <h2
                    id="home-welcome"
                    className="font-heading text-heading text-3xl font-semibold"
                >
                    {tHome("welcomeTitle")}
                </h2>
                <p className="text-ink-muted text-lg">{t("vision")}</p>
            </section>

            <section
                aria-labelledby="home-entries"
                className="bg-surface-muted py-16 md:py-24"
            >
                <div
                    data-reveal
                    className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6"
                >
                    <h2
                        id="home-entries"
                        className="font-heading text-heading text-3xl font-semibold"
                    >
                        {tHome("entriesTitle")}
                    </h2>
                    <ul className="grid gap-6 sm:grid-cols-2">
                        {entries.map(({ key, href, icon: Icon }) => (
                            <li key={key}>
                                <Link
                                    href={href}
                                    className="group bg-surface border-line shadow-card flex h-full flex-col overflow-hidden rounded-3xl border transition-shadow hover:shadow-md"
                                >
                                    <span
                                        aria-hidden
                                        className="from-navy to-navy-strong text-gold-soft relative flex h-36 items-center justify-center overflow-hidden bg-linear-to-br"
                                    >
                                        <span className="absolute inset-0 transition-transform group-hover:scale-[1.02]">
                                            <CrossPattern id={`cross-${key}`} />
                                        </span>
                                        <Icon
                                            className="relative size-10"
                                            strokeWidth={1.5}
                                        />
                                    </span>
                                    <span className="flex flex-col gap-1 p-6">
                                        <h3 className="font-heading text-heading text-xl font-semibold">
                                            {tHome(`entries.${key}.title`)}
                                        </h3>
                                        <span className="text-ink-muted">
                                            {tHome(`entries.${key}.body`)}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    );
}

/** The logo's cross, repeated faintly over a navy block (opacity from a token). */
function CrossPattern({ id }: { id: string }) {
    return (
        <svg
            aria-hidden
            className="text-surface pointer-events-none absolute inset-0 size-full opacity-(--hero-pattern-opacity)"
        >
            <defs>
                <pattern
                    id={id}
                    width="56"
                    height="56"
                    patternUnits="userSpaceOnUse"
                >
                    <path
                        d="M25 14h6v11h11v6H31v11h-6V31H14v-6h11z"
                        fill="currentColor"
                    />
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
    );
}
