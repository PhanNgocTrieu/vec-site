import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatEventTime } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import {
    audienceChoices,
    EVENT_COLUMNS,
    eventGroups,
    eventTitle,
    formDefaults,
    groupName,
    type EventRow,
} from "../data";
import { EventForm } from "../EventForm";
import { EventLifecycle } from "./EventLifecycle";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("detailTitle") };
}

/** One event: its details (events.view); edit, cancel or delete with events.manage. */
export default async function EventPage({
    params,
}: PageProps<"/admin/events/[id]">) {
    const user = await requirePermission("events.view");
    const canManage = can(user, "events.manage");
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
    const state = event.cancelled_at
        ? "cancelled"
        : event.published_at
          ? "published"
          : "draft";
    const groups = await eventGroups(supabase);
    const group = groups.find((g) => g.id === event.group_id);
    const audience = event.is_public
        ? t("audiencePublic")
        : group
          ? groupName(group, locale)
          : t("audienceGroup");
    const description =
        (locale === "vi"
            ? event.description_vi || event.description_en
            : event.description_en || event.description_vi) ?? null;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={eventTitle(event, locale)}
                crumbs={[{ label: t("title"), href: "/admin/events" }]}
                description={formatEventTime(event.starts_at, locale)}
                actions={
                    <StatusBadge
                        domain="event"
                        status={state}
                        label={t(`state.${state}`)}
                    />
                }
            />
            <Suspense>
                <DoneToast
                    messages={{
                        added: t("done.added"),
                        saved: t("done.saved"),
                    }}
                />
            </Suspense>

            {!canManage && (
                <dl className="border-line bg-surface shadow-card rounded-card grid gap-x-6 gap-y-2 border p-4 text-sm sm:grid-cols-[auto_1fr] md:p-6">
                    <dt className="text-muted-foreground">
                        {t("fields.location")}
                    </dt>
                    <dd>{event.location || "—"}</dd>
                    <dt className="text-muted-foreground">
                        {t("fields.audience")}
                    </dt>
                    <dd>{audience}</dd>
                    <dt className="text-muted-foreground">
                        {t("fields.description")}
                    </dt>
                    <dd className="break-words whitespace-pre-line">
                        {description || "—"}
                    </dd>
                </dl>
            )}

            {canManage && (
                <>
                    <section
                        aria-labelledby="event-edit"
                        className="flex flex-col gap-4"
                    >
                        <h2
                            id="event-edit"
                            className="font-heading text-heading text-xl font-semibold"
                        >
                            {t("editHeading")}
                        </h2>
                        <EventForm
                            key={event.version}
                            eventId={event.id}
                            version={event.version}
                            defaults={formDefaults(event)}
                            audiences={audienceChoices(
                                groups,
                                locale,
                                t("audiencePublic"),
                            )}
                        />
                    </section>

                    <EventLifecycle
                        id={event.id}
                        cancelled={event.cancelled_at !== null}
                    />
                </>
            )}
        </div>
    );
}
