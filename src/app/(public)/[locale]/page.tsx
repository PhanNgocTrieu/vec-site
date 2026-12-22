import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import type { Locale } from "@/i18n/routing";
import { localeAlternates } from "@/lib/site";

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

/**
 * The public site for now (spec-structure.md section 1): a "Coming soon" page. The real pages
 * come later, built from what the admin area keeps (Operation → public pages).
 */
export default async function HomePage({ params }: PageProps<"/[locale]">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Public");
    const tHome = await getTranslations("Home");

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
            <section
                aria-labelledby="coming-soon"
                className="from-navy to-navy-strong text-surface relative isolate overflow-hidden rounded-3xl bg-linear-to-br"
            >
                <CrossPattern id="cross-hero" />
                <div className="relative flex flex-col items-center gap-5 px-6 py-16 text-center md:px-12 md:py-24">
                    <Logo size={72} />
                    <p className="text-gold-soft text-sm font-semibold tracking-widest uppercase">
                        {tHome("eyebrow")}
                    </p>
                    <h1
                        id="coming-soon"
                        className="font-heading text-4xl leading-tight font-semibold md:text-5xl"
                    >
                        {t("churchName")}
                    </h1>
                    <p className="text-xl font-medium">{tHome("title")}</p>
                    <p className="text-surface/85 max-w-xl text-lg">
                        {tHome("body")}
                    </p>
                    <p className="text-surface/70 max-w-xl text-sm italic">
                        {t("vision")}
                    </p>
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
