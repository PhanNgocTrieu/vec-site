import { describe, expect, it } from "vitest";
import { churchSchema } from "@/content/church";
import { isPlaceholder, PLACEHOLDER_EN } from "@/content/placeholder";
import {
    allowIndexing,
    churchJsonLd,
    jsonLdScript,
    robotsFor,
} from "@/lib/seo";

// 002 T010: robots.txt only opens the site to search engines on a finished production
// build; the home page's structured data comes from src/content/church.ts.

describe("allowIndexing", () => {
    it("allows a production build with nothing left to fill in", () => {
        expect(
            allowIndexing({ vercelEnv: "production", launchProblems: [] }),
        ).toBe(true);
    });

    it("blocks production while placeholders or missing funds remain", () => {
        expect(
            allowIndexing({
                vercelEnv: "production",
                launchProblems: ["src/content/giving.ts: no giving fund"],
            }),
        ).toBe(false);
    });

    it.each([undefined, "preview", "development"])(
        "blocks a %s build even when content is complete",
        (vercelEnv) => {
            expect(allowIndexing({ vercelEnv, launchProblems: [] })).toBe(
                false,
            );
        },
    );
});

describe("robotsFor", () => {
    it("blocks everything when not allowed, and names the sitemap", () => {
        expect(
            robotsFor({ allow: false, siteUrl: "https://example.org" }),
        ).toEqual({
            rules: { userAgent: "*", disallow: "/" },
            sitemap: "https://example.org/sitemap.xml",
        });
    });

    it("allows the public site but never the admin area", () => {
        expect(
            robotsFor({ allow: true, siteUrl: "https://example.org/" }).rules,
        ).toEqual({ userAgent: "*", allow: "/", disallow: "/admin" });
    });
});

const church = churchSchema.parse({
    address: "1 Example Street, Da Nang",
    addressComplete: true,
    serviceTimes: [
        {
            id: "sunday-service",
            weekday: 0,
            time: "15:00",
            endTime: "17:00",
            language: "bilingual",
        },
        { id: "friday-prayer", weekday: 5, time: "19:30", language: "vi" },
    ],
    email: "hello@example.org",
    phone: "0900 000 000",
    social: [{ network: "facebook", url: "https://facebook.com/example" }],
});

const base = {
    name: "Vision English Church",
    description: "A church.",
    url: "https://example.org/",
    logoUrl: "https://example.org/apple-icon",
    isPlaceholder,
};

describe("churchJsonLd", () => {
    it("describes the church with its address, contact and service times", () => {
        expect(churchJsonLd({ ...base, church })).toEqual({
            "@context": "https://schema.org",
            "@type": "Church",
            name: "Vision English Church",
            description: "A church.",
            url: "https://example.org/",
            logo: "https://example.org/apple-icon",
            address: {
                "@type": "PostalAddress",
                streetAddress: "1 Example Street, Da Nang",
                addressCountry: "VN",
            },
            email: "hello@example.org",
            telephone: "0900000000",
            sameAs: ["https://facebook.com/example"],
            openingHoursSpecification: [
                {
                    "@type": "OpeningHoursSpecification",
                    dayOfWeek: "https://schema.org/Sunday",
                    opens: "15:00",
                    closes: "17:00",
                },
                {
                    "@type": "OpeningHoursSpecification",
                    dayOfWeek: "https://schema.org/Friday",
                    opens: "19:30",
                },
            ],
        });
    });

    it("leaves out fields that still hold a placeholder", () => {
        const data = churchJsonLd({
            ...base,
            church: {
                ...church,
                address: PLACEHOLDER_EN,
                phone: PLACEHOLDER_EN,
                social: [],
            },
        });
        expect(data).not.toHaveProperty("address");
        expect(data).not.toHaveProperty("telephone");
        expect(data).not.toHaveProperty("sameAs");
        expect(JSON.stringify(data)).not.toContain(PLACEHOLDER_EN);
    });
});

describe("jsonLdScript", () => {
    it("escapes < so the text cannot close the script element", () => {
        const out = jsonLdScript({ name: "</script><script>alert(1)" });
        expect(out).not.toContain("<");
        expect(JSON.parse(out)).toEqual({
            name: "</script><script>alert(1)",
        });
    });
});
