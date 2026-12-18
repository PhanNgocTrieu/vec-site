import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { audienceChoices, EMPTY_EVENT, eventGroups } from "../data";
import { EventForm } from "../EventForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("newHeading") };
}

/** Add an event (events.manage). */
export default async function NewEventPage() {
    await requirePermission("events.manage");
    const t = await getTranslations("Events");
    const locale = await getLocale();
    const groups = await eventGroups(await createClient());
    const audiences = audienceChoices(groups, locale, t("audiencePublic"));

    return (
        <section className="flex max-w-4xl flex-col gap-6">
            <PageHeader
                title={t("newHeading")}
                crumbs={[{ label: t("title"), href: "/admin/events" }]}
                description={t("newIntro")}
            />
            <EventForm defaults={EMPTY_EVENT} audiences={audiences} />
        </section>
    );
}
