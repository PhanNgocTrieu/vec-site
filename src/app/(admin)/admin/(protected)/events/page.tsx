import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, Plus } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { FORBIDDEN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { eventScope, managesAnyEvent, managesEvent } from "@/lib/events/access";
import { seatsTaken, type RegistrationStatus } from "@/lib/events/capacity";
import { formatEventTime } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import { eventTitle, groupName } from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Events");
    return { title: t("title") };
}

/** The events this user manages (005 US4, plan D16), newest first. */
export default async function EventsPage() {
    const user = await requireActiveUser();
    const scope = await eventScope(user);
    if (!managesAnyEvent(scope)) redirect(FORBIDDEN_PATH);
    const t = await getTranslations("Events");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("events")
        .select(
            "id, title_en, title_vi, starts_at, is_public, group_id, published_at, cancelled_at, registration_enabled, capacity, event_registrations(id, status, guests, created_at)",
        )
        .order("starts_at", { ascending: false });
    if (error) throw error;
    // Public events are readable by everyone signed in: list only those this user manages.
    const events = data.filter((e) => managesEvent(scope, e));
    const groups = new Map(scope.groups.map((g) => [g.id, g]));
    const audience = (e: { is_public: boolean; group_id: string | null }) => {
        if (e.is_public) return t("audiencePublic");
        const g = e.group_id ? groups.get(e.group_id) : undefined;
        return g ? groupName(g, locale) : t("audienceGroup");
    };
    const state = (e: {
        cancelled_at: string | null;
        published_at: string | null;
    }) =>
        e.cancelled_at ? "cancelled" : e.published_at ? "published" : "draft";
    const seats = (e: (typeof events)[number]) => {
        const rows = e.event_registrations.map((r) => ({
            id: r.id,
            status: r.status as RegistrationStatus,
            guests: r.guests,
            createdAt: r.created_at,
        }));
        const taken = seatsTaken(rows);
        const waiting = rows.filter((r) => r.status === "waitlisted").length;
        return e.registration_enabled
            ? t("seats", {
                  taken,
                  capacity: e.capacity ?? "∞",
                  waiting,
              })
            : t("noRegistration");
    };

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <Button asChild>
                        <Link href="/admin/events/new">
                            <Plus aria-hidden />
                            {t("addButton")}
                        </Link>
                    </Button>
                }
            />
            <Suspense>
                <DoneToast messages={{ deleted: t("done.deleted") }} />
            </Suspense>
            <DataTableCard
                headingId="events-list"
                title={t("listTitle")}
                count={events.length}
                empty={
                    events.length === 0 ? (
                        <EmptyState
                            icon={CalendarDays}
                            headingLevel="h3"
                            title={t("empty.title")}
                            body={t("empty.body")}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.title")}</TableHead>
                                <TableHead>{t("columns.when")}</TableHead>
                                <TableHead>{t("columns.audience")}</TableHead>
                                <TableHead>
                                    {t("columns.registrations")}
                                </TableHead>
                                <TableHead>{t("columns.state")}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {events.map((e) => (
                                <TableRow key={e.id} data-event={e.id}>
                                    <TableCell className="font-medium">
                                        <Link
                                            href={`/admin/events/${e.id}`}
                                            className="underline underline-offset-4"
                                        >
                                            {eventTitle(e, locale)}
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        {formatEventTime(e.starts_at, locale)}
                                    </TableCell>
                                    <TableCell>{audience(e)}</TableCell>
                                    <TableCell>{seats(e)}</TableCell>
                                    <TableCell>
                                        <StatusBadge
                                            domain="event"
                                            status={state(e)}
                                            label={t(`state.${state(e)}`)}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {events.map((e) => (
                            <RowCard key={e.id} className="flex flex-col gap-1">
                                <Link
                                    href={`/admin/events/${e.id}`}
                                    className="font-semibold underline underline-offset-4"
                                >
                                    {eventTitle(e, locale)}
                                </Link>
                                <p className="text-sm">
                                    {formatEventTime(e.starts_at, locale)} ·{" "}
                                    {audience(e)}
                                </p>
                                <p className="text-muted-foreground text-sm">
                                    {seats(e)}
                                </p>
                                <div>
                                    <StatusBadge
                                        domain="event"
                                        status={state(e)}
                                        label={t(`state.${state(e)}`)}
                                    />
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
