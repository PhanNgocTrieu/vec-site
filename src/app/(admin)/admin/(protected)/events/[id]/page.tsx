import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { DoneToast } from "@/components/admin/DoneToast";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { FORBIDDEN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { eventScope, managesEvent } from "@/lib/events/access";
import {
    canPromote,
    firstWaitlisted,
    seatsTaken,
    type RegistrationStatus,
} from "@/lib/events/capacity";
import { formatEventTime } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import {
    audienceChoices,
    EVENT_COLUMNS,
    eventTitle,
    formDefaults,
    questionsOf,
    type EventRow,
} from "../data";
import { EventForm } from "../EventForm";
import { EventLifecycle } from "./EventLifecycle";
import { Registrations } from "./Registrations";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("editHeading") };
}

/** One event: its details, and who registered (005 US4). */
export default async function EventPage({
    params,
}: PageProps<"/admin/events/[id]">) {
    const user = await requireActiveUser();
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const scope = await eventScope(user);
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
    if (!managesEvent(scope, event)) redirect(FORBIDDEN_PATH);

    const { data: regs, error: regsError } = await supabase
        .from("event_registrations")
        .select(
            "id, full_name, email, phone, guests, answers, status, attended_at, source, created_at, purged_at",
        )
        .eq("event_id", id)
        .order("created_at");
    if (regsError) throw regsError;
    const seatRows = regs.map((r) => ({
        id: r.id,
        status: r.status as RegistrationStatus,
        guests: r.guests,
        createdAt: r.created_at,
    }));
    const first = firstWaitlisted(seatRows);
    const state = event.cancelled_at
        ? "cancelled"
        : event.published_at
          ? "published"
          : "draft";
    const audiences = audienceChoices(scope, locale, t("audiencePublic"));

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

            {event.registration_enabled && (
                <Registrations
                    eventId={event.id}
                    questions={questionsOf(event).map((q) => ({
                        id: q.id,
                        label:
                            (locale === "vi"
                                ? q.labelVi || q.labelEn
                                : q.labelEn || q.labelVi) ?? "",
                    }))}
                    capacity={event.capacity}
                    taken={seatsTaken(seatRows)}
                    firstWaitlistedId={first?.id ?? null}
                    canPromote={canPromote(seatRows, event.capacity)}
                    open={event.cancelled_at === null}
                    rows={regs.map((r) => ({
                        id: r.id,
                        name: r.full_name,
                        email: r.email,
                        phone: r.phone,
                        guests: r.guests,
                        answers: (r.answers ?? {}) as Record<string, string>,
                        status: r.status as RegistrationStatus,
                        attended: r.attended_at !== null,
                        registeredAt: formatEventTime(r.created_at, locale),
                        purged: r.purged_at !== null,
                    }))}
                />
            )}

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
                    audiences={audiences}
                />
            </section>

            <EventLifecycle
                id={event.id}
                cancelled={event.cancelled_at !== null}
                hasRegistrations={regs.length > 0}
            />
        </div>
    );
}
