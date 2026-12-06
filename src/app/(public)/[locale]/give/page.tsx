import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FundCard } from "@/components/public/FundCard";
import { selectFunds } from "@/content/give-funds";
import type { Locale } from "@/i18n/routing";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/give">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Give" });
    return {
        title: t("title"),
        description: t("description"),
        alternates: localeAlternates("/give", locale as Locale),
    };
}

/** 002 US4: bank transfer details and a VietQR code per fund. No payments on the site. */
export default async function GivePage({
    params,
}: PageProps<"/[locale]/give">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Give");
    const funds = selectFunds(process.env);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
            <header className="flex flex-col gap-3">
                <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-lg">{t("intro")}</p>
            </header>

            {funds.length === 0 ? (
                <p className="bg-muted rounded-xl p-6">{t("empty")}</p>
            ) : (
                <>
                    <p>{t("howTo")}</p>
                    {funds.map((fund) => (
                        <FundCard key={fund.id} fund={fund} />
                    ))}
                </>
            )}

            <aside
                aria-labelledby="scam-warning"
                className="border-brand-gold bg-muted flex flex-col gap-2 rounded-xl border-l-4 p-5"
            >
                <h2 id="scam-warning" className="text-brand-navy font-semibold">
                    {t("scamTitle")}
                </h2>
                <p>{t("scam")}</p>
            </aside>
        </div>
    );
}
