import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "../../globals.css";

// Every admin page depends on the signed-in user (session, language, permissions),
// so admin routes render per request instead of from a prerendered shell.
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
    const locale = await getLocale();
    return (
        <html lang={locale}>
            <body>
                <NextIntlClientProvider>{children}</NextIntlClientProvider>
            </body>
        </html>
    );
}
