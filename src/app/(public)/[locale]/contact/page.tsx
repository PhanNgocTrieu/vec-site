import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { church } from "@/content/church";
import { isPlaceholder, placeholderFor } from "@/content/placeholder";
import type { Locale } from "@/i18n/routing";
import { telHref } from "@/lib/service-times";
import { localeAlternates } from "@/lib/site";
import { ContactForm } from "./ContactForm";

const NETWORKS = {
    facebook: "Facebook",
    youtube: "YouTube",
    zalo: "Zalo",
    instagram: "Instagram",
} as const;

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/contact">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Contact" });
    return {
        title: t("title"),
        description: t("description"),
        alternates: localeAlternates("/contact", locale as Locale),
    };
}

/** 002 US5: the church's contact details and the contact form. */
export default async function ContactPage({
    params,
}: PageProps<"/[locale]/contact">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Contact");
    const heading = "font-heading text-brand-navy text-xl font-semibold";
    const value = (v: string) =>
        isPlaceholder(v) ? placeholderFor(locale) : v;
    const link = "text-brand-navy font-medium underline underline-offset-4";

    return (
        <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-12 sm:px-6">
            <header className="flex max-w-3xl flex-col gap-3">
                <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-lg">{t("intro")}</p>
            </header>

            <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
                <section
                    aria-labelledby="contact-info"
                    className="flex flex-col gap-4"
                >
                    <h2 id="contact-info" className={heading}>
                        {t("infoTitle")}
                    </h2>
                    <dl className="flex flex-col gap-3">
                        <div>
                            <dt className="text-muted-foreground text-sm">
                                {t("emailLabel")}
                            </dt>
                            <dd>
                                {isPlaceholder(church.email) ? (
                                    value(church.email)
                                ) : (
                                    <a
                                        href={`mailto:${church.email}`}
                                        className={`${link} break-all`}
                                    >
                                        {church.email}
                                    </a>
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground text-sm">
                                {t("phoneLabel")}
                            </dt>
                            <dd>
                                {church.contactName && (
                                    <span>{church.contactName}: </span>
                                )}
                                {isPlaceholder(church.phone) ? (
                                    value(church.phone)
                                ) : (
                                    <a
                                        href={telHref(church.phone)}
                                        className={link}
                                    >
                                        {church.phone}
                                    </a>
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground text-sm">
                                {t("addressLabel")}
                            </dt>
                            <dd>
                                <address className="not-italic">
                                    {value(church.address)}
                                </address>
                            </dd>
                        </div>
                        {church.social.length > 0 && (
                            <div>
                                <dt className="text-muted-foreground text-sm">
                                    {t("socialLabel")}
                                </dt>
                                <dd className="flex flex-wrap gap-3">
                                    {church.social.map((s) => (
                                        <a
                                            key={s.network}
                                            href={s.url}
                                            rel="noopener"
                                            className={link}
                                        >
                                            {NETWORKS[s.network]}
                                        </a>
                                    ))}
                                </dd>
                            </div>
                        )}
                    </dl>
                </section>

                <section
                    aria-labelledby="contact-form"
                    className="flex flex-col gap-4"
                >
                    <h2 id="contact-form" className={heading}>
                        {t("formTitle")}
                    </h2>
                    <ContactForm />
                </section>
            </div>
        </div>
    );
}
