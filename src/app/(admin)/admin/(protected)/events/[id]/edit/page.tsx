import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    audienceChoices,
    EVENT_COLUMNS,
    eventGroups,
    eventTitle,
    formDefaults,
    type EventRow,
} from "../../data";
import { EventForm } from "../../EventForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("editHeading") };
}

/** Edit an event (events.manage); saving goes back to its page. */
export default async function EditEventPage({
    params,
}: PageProps<"/admin/events/[id]/edit">) {
    await requirePermission("events.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Events");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!data) notFound();
    const event = data as EventRow;
    const groups = await eventGroups(supabase);

    return (
        <div className="flex max-w-4xl flex-col gap-6">
            <PageHeader
                title={t("editHeading")}
                crumbs={[
                    { label: t("title"), href: "/admin/events" },
                    {
                        label: eventTitle(event, locale),
                        href: `/admin/events/${event.id}`,
                    },
                ]}
            />
            <EventForm
                key={event.version}
                eventId={event.id}
                version={event.version}
                defaults={formDefaults(event)}
                audiences={audienceChoices(groups, locale, t("audiencePublic"))}
            />
        </div>
    );
}
