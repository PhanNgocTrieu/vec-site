import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { PUBLIC_PAGES } from "@/lib/public-pages";
import { publicPageUrl } from "@/lib/site";

/** sitemap.xml (002 plan D11): every public page in each language, with its alternates. */
export default function sitemap(): MetadataRoute.Sitemap {
    return PUBLIC_PAGES.flatMap((href) => {
        const languages = Object.fromEntries(
            routing.locales.map((l) => [l, publicPageUrl(href, l)]),
        );
        return routing.locales.map((locale) => ({
            url: publicPageUrl(href, locale),
            alternates: { languages },
        }));
    });
}
