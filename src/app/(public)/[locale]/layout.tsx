import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/site";
import { inter, lora } from "@/styles/fonts";
import "../../globals.css";

export function generateStaticParams() {
    return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
    params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) return {};
    const t = await getTranslations({ locale, namespace: "Public" });
    return {
        metadataBase: SITE_URL,
        // Pages give their own title; it shows as "Page | Vision English Church".
        title: {
            template: `%s | ${t("churchName")}`,
            default: t("churchName"),
        },
        description: t("vision"),
        // The image itself is opengraph-image.tsx next to this layout.
        openGraph: {
            type: "website",
            siteName: t("churchName"),
            locale: locale === "vi" ? "vi_VN" : "en_US",
        },
    };
}

export default async function PublicLayout({
    children,
    params,
}: LayoutProps<"/[locale]">) {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    setRequestLocale(locale);
    const t = await getTranslations("Public");

    return (
        <html lang={locale} className={`${inter.variable} ${lora.variable}`}>
            <body className="flex min-h-dvh flex-col antialiased">
                <NextIntlClientProvider>
                    <a
                        href="#content"
                        className="bg-primary text-primary-foreground sr-only rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
                    >
                        {t("skipToContent")}
                    </a>
                    <PublicHeader />
                    <main id="content" className="flex-1">
                        {children}
                    </main>
                    <PublicFooter />
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
