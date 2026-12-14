import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { FORBIDDEN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { eventScope, managesAnyEvent } from "@/lib/events/access";
import { audienceChoices, EMPTY_EVENT } from "../data";
import { EventForm } from "../EventForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("newHeading") };
}

/** Add an event (005 US4). */
export default async function NewEventPage() {
    const user = await requireActiveUser();
    const scope = await eventScope(user);
    if (!managesAnyEvent(scope)) redirect(FORBIDDEN_PATH);
    const t = await getTranslations("Events");
    const locale = await getLocale();
    const audiences = audienceChoices(scope, locale, t("audiencePublic"));

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("newHeading")}
                crumbs={[{ label: t("title"), href: "/admin/events" }]}
                description={t("newIntro")}
            />
            <EventForm
                defaults={{
                    ...EMPTY_EVENT,
                    audience: audiences.length === 1 ? audiences[0].value : "",
                }}
                audiences={audiences}
            />
        </section>
    );
}
