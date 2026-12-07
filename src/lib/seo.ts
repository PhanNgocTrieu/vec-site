// Search engines and link previews (002 plan D4, D11). Pure functions: the route files
// (src/app/robots.ts, sitemap.ts, the home page) pass in the environment and content.
import type { MetadataRoute } from "next";
import type { Church } from "@/content/church";

/**
 * Whether search engines may index the site: only a production build with nothing left
 * to fill in (`pnpm check:launch` passes). Previews, local builds and a production site
 * that still shows placeholders are blocked, so Google never lists unfinished pages.
 */
export function allowIndexing(input: {
    vercelEnv: string | undefined;
    launchProblems: string[];
}): boolean {
    return (
        input.vercelEnv === "production" && input.launchProblems.length === 0
    );
}

export function robotsFor(input: {
    allow: boolean;
    siteUrl: string;
}): MetadataRoute.Robots {
    return {
        rules: input.allow
            ? { userAgent: "*", allow: "/", disallow: "/admin" }
            : { userAgent: "*", disallow: "/" },
        sitemap: new URL("/sitemap.xml", input.siteUrl).toString(),
    };
}

const WEEKDAYS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
] as const;

/** Digits and a leading +, as schema.org expects for telephone. */
function plainPhone(phone: string): string {
    return phone.replace(/[^\d+]/g, "");
}

/**
 * schema.org `Church` for the home page: name, address, contact and service times, from
 * src/content/church.ts. Fields still holding a placeholder are left out.
 */
export function churchJsonLd(input: {
    church: Church;
    name: string;
    description: string;
    url: string;
    logoUrl: string;
    isPlaceholder: (value: string) => boolean;
}): Record<string, unknown> {
    const { church, isPlaceholder } = input;
    const known = (value: string | undefined) =>
        value && !isPlaceholder(value) ? value : undefined;
    const address = known(church.address);
    const phone = known(church.phone);
    return {
        "@context": "https://schema.org",
        "@type": "Church",
        name: input.name,
        description: input.description,
        url: input.url,
        logo: input.logoUrl,
        ...(address && {
            address: {
                "@type": "PostalAddress",
                streetAddress: address,
                addressCountry: "VN",
            },
        }),
        ...(known(church.email) && { email: church.email }),
        ...(phone && { telephone: plainPhone(phone) }),
        ...(church.social.length > 0 && {
            sameAs: church.social.map((s) => s.url),
        }),
        openingHoursSpecification: church.serviceTimes.map((s) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: `https://schema.org/${WEEKDAYS[s.weekday]}`,
            opens: s.time,
            ...(s.endTime && { closes: s.endTime }),
        })),
    };
}

/**
 * JSON for a <script type="application/ld+json">: "<" is escaped so no text in it can
 * close the script element.
 */
export function jsonLdScript(data: unknown): string {
    return JSON.stringify(data).replace(/</g, "\\u003c");
}
