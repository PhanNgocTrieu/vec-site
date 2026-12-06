import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isPlaceholder } from "@/content/placeholder";
import type { Locale } from "@/i18n/routing";
import { localeAlternates } from "@/lib/site";

const VISION_POINTS = [
    "family",
    "disciples",
    "makeDisciples",
    "missionaries",
    "plantChurch",
] as const;
const VALUES = [
    "scripture",
    "prayer",
    "kingdom",
    "unity",
    "faith",
    "generosity",
    "service",
    "community",
    "learning",
    "cultures",
] as const;
const DISCIPLESHIP = ["yearOne", "yearTwo", "topics"] as const;

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/about">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "About" });
    return {
        title: t("title"),
        description: t("description"),
        alternates: localeAlternates("/about", locale as Locale),
    };
}

/**
 * 002 US2: what the church believes and where it is heading. No list or photos of
 * pastors, leaders or members (personal data; out of scope).
 */
export default async function AboutPage({
    params,
}: PageProps<"/[locale]/about">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("About");
    const heading = "font-heading text-brand-navy text-xl font-semibold";
    const beliefs = t("beliefs");

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6">
            <header className="flex flex-col gap-3">
                <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-muted-foreground italic">{t("verse")}</p>
            </header>

            <section aria-labelledby="story" className="flex flex-col gap-3">
                <h2 id="story" className={heading}>
                    {t("storyTitle")}
                </h2>
                <p>{t("story")}</p>
            </section>

            <section aria-labelledby="vision" className="flex flex-col gap-4">
                <h2 id="vision" className={heading}>
                    {t("visionTitle")}
                </h2>
                <p className="border-brand-gold border-l-4 pl-4 text-lg">
                    {t("vision")}
                </p>
                <dl className="grid gap-4 sm:grid-cols-2">
                    {VISION_POINTS.map((point) => (
                        <div
                            key={point}
                            className="bg-muted flex flex-col gap-1 rounded-xl p-4"
                        >
                            <dt className="text-brand-navy font-semibold">
                                {t(`visionPoints.${point}.title`)}
                            </dt>
                            <dd>{t(`visionPoints.${point}.body`)}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section aria-labelledby="mission" className="flex flex-col gap-3">
                <h2 id="mission" className={heading}>
                    {t("missionTitle")}
                </h2>
                <p>{t("mission")}</p>
            </section>

            <section aria-labelledby="values" className="flex flex-col gap-3">
                <h2 id="values" className={heading}>
                    {t("valuesTitle")}
                </h2>
                <ol className="grid list-decimal gap-2 pl-6 sm:grid-cols-2">
                    {VALUES.map((value) => (
                        <li key={value}>{t(`values.${value}`)}</li>
                    ))}
                </ol>
            </section>

            <section
                aria-labelledby="discipleship"
                className="flex flex-col gap-3"
            >
                <h2 id="discipleship" className={heading}>
                    {t("discipleshipTitle")}
                </h2>
                {DISCIPLESHIP.map((part) => (
                    <p key={part}>{t(`discipleship.${part}`)}</p>
                ))}
            </section>

            <section aria-labelledby="beliefs" className="flex flex-col gap-3">
                <h2 id="beliefs" className={heading}>
                    {t("beliefsTitle")}
                </h2>
                <p
                    className={
                        isPlaceholder(beliefs)
                            ? "text-muted-foreground"
                            : "whitespace-pre-line"
                    }
                >
                    {beliefs}
                </p>
            </section>
        </div>
    );
}
