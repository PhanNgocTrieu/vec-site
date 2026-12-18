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
import { cn } from "@/lib/utils";
import {
    EVENT_COLUMNS,
    eventGroups,
    eventTitle,
    groupName,
    type EventRow,
} from "../data";
import { EventLifecycle } from "./EventLifecycle";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("detailTitle") };
}

/**
 * One event, to read (owner, 2026-12-18): its details in one card. With events.manage,
 * "Edit" opens the edit page, and cancel or delete are in the ⋮ menu.
 */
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

    const title = eventTitle(event, locale);
    const start = formatEventTime(event.starts_at, locale);
    const when = event.ends_at
        ? `${start} – ${formatEventTime(event.ends_at, locale)}`
        : start;
    const info: { label: string; value: React.ReactNode; wide?: boolean }[] = [
        { label: t("fields.time"), value: when, wide: true },
        { label: t("fields.location"), value: event.location || "—" },
        { label: t("fields.audience"), value: audience },
        {
            label: t("fields.status"),
            value: (
                <StatusBadge
                    domain="event"
                    status={state}
                    label={t(`state.${state}`)}
                />
            ),
        },
        { label: t("fields.slug"), value: event.slug },
        {
            label: t("fields.description"),
            value: description || t("noDescription"),
            wide: true,
        },
    ];

    // One width for the header and the card, so they line up (owner, 2026-12-18).
    return (
        <div className="flex max-w-4xl flex-col gap-6">
            <PageHeader
                title={title}
                crumbs={[{ label: t("title"), href: "/admin/events" }]}
                description={when}
                actions={
                    canManage ? (
                        <EventLifecycle
                            id={event.id}
                            title={title}
                            cancelled={event.cancelled_at !== null}
                        />
                    ) : (
                        <StatusBadge
                            domain="event"
                            status={state}
                            label={t(`state.${state}`)}
                        />
                    )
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
            {event.cancelled_at && (
                <p className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm">
                    {t("cancelledNotice")}
                </p>
            )}

            <section
                aria-labelledby="event-info"
                className="border-line bg-surface rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="event-info"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {t("infoTitle")}
                </h2>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
                    {info.map((row) => (
                        <div
                            key={row.label}
                            data-info={row.label}
                            className={cn(
                                "flex min-w-0 flex-col gap-1",
                                row.wide && "col-span-2 md:col-span-4",
                            )}
                        >
                            <dt className="text-ink-muted text-xs font-semibold tracking-wide uppercase">
                                {row.label}
                            </dt>
                            <dd className="text-ink break-words whitespace-pre-line">
                                {row.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>
        </div>
    );
}
