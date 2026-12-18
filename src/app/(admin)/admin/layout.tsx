import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { beVietnam, inter, playfair } from "@/styles/fonts";
import "../../globals.css";

// Every admin page depends on the signed-in user (session, language, permissions),
// so admin routes render per request instead of from a prerendered shell.
// Each admin page must also export `instant = false` (checked by tests/unit/admin-pages.test.ts).
export const instant = false;

// Never in search results, whatever robots.txt says (002 plan D4).
// Each page may set its own title, shown before the site name.
export const metadata: Metadata = {
    title: {
        default: "Admin · Vision English Church",
        template: "%s · Vision English Church",
    },
    robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
    const locale = await getLocale();
    return (
        <html
            lang={locale}
            className={`admin-theme ${inter.variable} ${playfair.variable} ${beVietnam.variable}`}
        >
            <body className="min-h-dvh antialiased">
                <NextIntlClientProvider>{children}</NextIntlClientProvider>
            </body>
        </html>
    );
}
