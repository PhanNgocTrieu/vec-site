import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
    locales: ["en", "vi"],
    defaultLocale: "en",
    // English at `/`, Vietnamese at `/vi/...`.
    localePrefix: "as-needed",
    // Keep URLs stable: never redirect based on the browser's language.
    localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
