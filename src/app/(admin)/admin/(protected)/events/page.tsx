import type { Metadata } from "next";
import { CalendarHeart } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth/permissions";
import { publishDefaults, publishState } from "@/lib/content/publish";
import { EVENT_TIME_ZONE, toTimeInput } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/validation/content";
import { deleteEvent } from "./actions";
import { EventDialog } from "./EventDialog";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("PublicPages");
    return { title: t("events.title") };
}

/**
 * Operation → Events (spec 3.3, decision 46): events announced on the public site, newest
 * first. They are not plans and do not appear in the calendar. Every admin user reads;
 * content.manage adds, edits and deletes.
 */
export default async function EventsPage() {
    const user = await requirePermission("admin.access");
    const canManage = can(user, "content.manage");
    const t = await getTranslations("PublicPages");
    const tc = await getTranslations("Content");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("public_events")
        .select(
            "id, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at, featured, publish_at",
        )
        .order("starts_at", { ascending: false });
    if (error) throw error;

    const now = new Date();
    type Row = (typeof data)[number];
    const name = (e: Row) => localized(e.title_en, e.title_vi, locale);
    const when = (iso: string) =>
        format.dateTime(new Date(iso), {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: EVENT_TIME_ZONE,
        });
    const status = (e: Row) => {
        const state = publishState(e.publish_at, now);
        return (
            <span className="flex flex-wrap items-center gap-1">
                <StatusBadge
                    domain="publish"
                    status={state}
                    label={tc(`states.${state}`)}
                />
                {e.featured && (
                    <StatusBadge
                        tone="info"
                        label={t("events.featuredBadge")}
                    />
                )}
            </span>
        );
    };
    const actions = (e: Row) =>
        canManage && (
            <div className="flex items-center justify-end gap-1">
                <EventDialog
                    label={t("events.editLabel", { title: name(e) })}
                    event={{
                        id: e.id,
                        values: {
                            titleEn: e.title_en ?? "",
                            titleVi: e.title_vi ?? "",
                            descriptionEn: e.description_en ?? "",
                            descriptionVi: e.description_vi ?? "",
                            location: e.location ?? "",
                            startsAt: toTimeInput(e.starts_at),
                            endsAt: toTimeInput(e.ends_at),
                            featured: e.featured,
                            ...publishDefaults(e.publish_at, now),
                        },
                    }}
                />
                <ConfirmDelete
                    action={deleteEvent.bind(null, e.id)}
                    buttonLabel={t("events.delete")}
                    label={t("events.deleteLabel", { title: name(e) })}
                    title={t("events.deleteTitle", { title: name(e) })}
                    text={t("events.deleteText")}
                    confirm={t("events.delete")}
                    cancel={t("cancel")}
                    errors={{
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                />
            </div>
        );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("events.title")}
                description={t("events.intro")}
            />
            <DataTableCard
                headingId="public-events"
                title={t("events.listTitle")}
                count={data.length}
                actions={canManage && <EventDialog />}
                empty={
                    data.length === 0 ? (
                        <EmptyState
                            icon={CalendarHeart}
                            headingLevel="h3"
                            title={t("events.empty")}
                            body={
                                canManage
                                    ? t("events.emptyBody")
                                    : t("events.emptyReadOnly")
                            }
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <caption className="sr-only">
                            {t("events.listTitle")}
                        </caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead scope="col">
                                    {t("events.columns.event")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("events.columns.when")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("events.columns.location")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("events.columns.status")}
                                </TableHead>
                                {canManage && (
                                    <TableHead scope="col">
                                        <span className="sr-only">
                                            {t("events.columns.actions")}
                                        </span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.map((e) => (
                                <TableRow key={e.id} data-public-event>
                                    <th
                                        scope="row"
                                        className="text-heading px-4 py-2 text-left align-middle font-semibold break-words"
                                    >
                                        {name(e)}
                                    </th>
                                    <TableCell className="whitespace-nowrap">
                                        {when(e.starts_at)}
                                    </TableCell>
                                    <TableCell>{e.location ?? "—"}</TableCell>
                                    <TableCell>{status(e)}</TableCell>
                                    {canManage && (
                                        <TableCell>{actions(e)}</TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {data.map((e) => (
                            <RowCard key={e.id}>
                                <div
                                    data-public-event
                                    className="flex flex-col gap-2"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="text-heading font-semibold break-words">
                                            {name(e)}
                                        </span>
                                        {status(e)}
                                    </div>
                                    <p className="text-ink-muted text-sm">
                                        {when(e.starts_at)}
                                        {e.location && ` · ${e.location}`}
                                    </p>
                                    {actions(e)}
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
