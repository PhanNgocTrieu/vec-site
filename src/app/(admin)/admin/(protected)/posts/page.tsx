import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Newspaper, Plus } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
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
import { can, requirePermission } from "@/lib/auth/permissions";
import { publishState } from "@/lib/content/publish";
import { EVENT_TIME_ZONE } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/validation/content";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Posts");
    return { title: t("title") };
}

/**
 * Operation → Posts (spec 3.3, decision 22): posts for the public site, drafts first,
 * then by publish time, newest first. content.manage writes; every admin user reads.
 */
export default async function PostsPage() {
    const user = await requirePermission("admin.access");
    const canManage = can(user, "content.manage");
    const t = await getTranslations("Posts");
    const tc = await getTranslations("Content");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("posts")
        .select("id, kind, title_en, title_vi, publish_at, updated_at")
        .order("publish_at", { ascending: false, nullsFirst: true })
        .order("updated_at", { ascending: false });
    if (error) throw error;

    const now = new Date();
    const status = (p: (typeof data)[number]) => {
        const state = publishState(p.publish_at, now);
        return (
            <StatusBadge
                domain="publish"
                status={state}
                label={tc(`states.${state}`)}
            />
        );
    };
    const when = (p: (typeof data)[number]) =>
        p.publish_at
            ? format.dateTime(new Date(p.publish_at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: EVENT_TIME_ZONE,
              })
            : "—";
    const title = (p: (typeof data)[number]) => (
        <Link
            href={`/admin/posts/${p.id}`}
            className="text-heading font-semibold break-words underline-offset-4 hover:underline"
        >
            {localized(p.title_en, p.title_vi, locale)}
        </Link>
    );

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{ added: tc("added"), deleted: tc("deleted") }}
                />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canManage && (
                        <Button asChild>
                            <Link href="/admin/posts/new">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            <DataTableCard
                headingId="post-list"
                title={t("listTitle")}
                count={data.length}
                empty={
                    data.length === 0 ? (
                        <EmptyState
                            icon={Newspaper}
                            headingLevel="h3"
                            title={t("empty")}
                            body={canManage ? t("emptyBody") : undefined}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <caption className="sr-only">{t("listTitle")}</caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead scope="col">
                                    {t("fields.title")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("fields.kind")}
                                </TableHead>
                                <TableHead scope="col">
                                    {tc("status")}
                                </TableHead>
                                <TableHead scope="col">
                                    {tc("publishTime")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.map((p) => (
                                <TableRow key={p.id} data-post>
                                    <th
                                        scope="row"
                                        className="px-4 py-2 text-left align-middle font-normal"
                                    >
                                        {title(p)}
                                    </th>
                                    <TableCell>
                                        {t(`kinds.${p.kind}`)}
                                    </TableCell>
                                    <TableCell>{status(p)}</TableCell>
                                    <TableCell className="whitespace-nowrap">
                                        {when(p)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {data.map((p) => (
                            <RowCard key={p.id}>
                                <div data-post className="flex flex-col gap-2">
                                    <div className="flex items-start justify-between gap-2">
                                        {title(p)}
                                        {status(p)}
                                    </div>
                                    <p className="text-ink-muted text-sm">
                                        {t(`kinds.${p.kind}`)} · {when(p)}
                                    </p>
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
