import type { Metadata } from "next";
import Link from "next/link";
import { SlideMark } from "@/components/admin/TabMotion";
import { TabPanel } from "@/components/admin/TabPanel";
import { Suspense } from "react";
import { BookOpen, Mic, Plus } from "lucide-react";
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
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { localized } from "@/lib/validation/content";

// Admin pages render per request (see the admin layout).
export const instant = false;

const TABS = ["sermons", "books"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Resources");
    return { title: t("title") };
}

type Row = {
    id: string;
    href: string;
    title: string;
    by: string;
    date: string;
    publishAt: string | null;
};

/**
 * Operation → Resources (spec 3.3, decision 22): sermons and books, one tab each.
 * content.manage writes; every admin user reads.
 */
export default async function ResourcesPage({
    searchParams,
}: PageProps<"/admin/resources">) {
    const user = await requirePermission("admin.access");
    const canManage = can(user, "content.manage");
    const params = await searchParams;
    const tab: Tab = params.tab === "books" ? "books" : "sermons";
    const t = await getTranslations("Resources");
    const ts = await getTranslations(tab === "books" ? "Books" : "Sermons");
    const tc = await getTranslations("Content");
    const locale = await getLocale();
    const format = await getFormatter();
    const supabase = await createClient();

    let rows: Row[];
    if (tab === "sermons") {
        const { data, error } = await supabase
            .from("sermons")
            .select("id, title_en, title_vi, preacher, preached_on, publish_at")
            .order("preached_on", { ascending: false, nullsFirst: true })
            .order("created_at", { ascending: false });
        if (error) throw error;
        rows = data.map((s) => ({
            id: s.id,
            href: `/admin/resources/sermons/${s.id}`,
            title: localized(s.title_en, s.title_vi, locale),
            by: s.preacher ?? "—",
            date: s.preached_on
                ? format.dateTime(new Date(`${s.preached_on}T00:00:00Z`), {
                      dateStyle: "medium",
                      timeZone: "UTC",
                  })
                : "—",
            publishAt: s.publish_at,
        }));
    } else {
        const { data, error } = await supabase
            .from("books")
            .select("id, title, author, link_url, file_name, publish_at")
            .order("title");
        if (error) throw error;
        rows = data.map((b) => ({
            id: b.id,
            href: `/admin/resources/books/${b.id}`,
            title: b.title,
            by: b.author ?? "—",
            date:
                [b.link_url && t("hasLink"), b.file_name && t("hasFile")]
                    .filter(Boolean)
                    .join(" · ") || "—",
            publishAt: b.publish_at,
        }));
    }

    const now = new Date();
    const status = (r: Row) => {
        const state = publishState(r.publishAt, now);
        return (
            <StatusBadge
                domain="publish"
                status={state}
                label={tc(`states.${state}`)}
            />
        );
    };
    const title = (r: Row) => (
        <Link
            href={r.href}
            className="text-heading font-semibold break-words underline-offset-4 hover:underline"
        >
            {r.title}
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
                            <Link href={`/admin/resources/${tab}/new`}>
                                <Plus aria-hidden />
                                {ts("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            <nav
                data-slide-group
                aria-label={t("tabsLabel")}
                className="flex flex-wrap gap-2"
            >
                {TABS.map((k) => (
                    <Link
                        key={k}
                        href={`/admin/resources?tab=${k}`}
                        aria-current={k === tab ? "page" : undefined}
                        className={cn(
                            "relative isolate inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-medium transition-colors",
                            k === tab
                                ? "text-primary-foreground border-transparent"
                                : "border-line bg-surface text-ink hover:bg-muted",
                        )}
                    >
                        {k === tab && (
                            <SlideMark className="bg-primary -inset-px -z-10 h-[calc(100%+2px)] w-[calc(100%+2px)] rounded-full" />
                        )}
                        {t(`tabs.${k}`)}
                    </Link>
                ))}
            </nav>
            <TabPanel key={tab}>
                <DataTableCard
                    headingId="resource-list"
                    title={t(`tabs.${tab}`)}
                    count={rows.length}
                    empty={
                        rows.length === 0 ? (
                            <EmptyState
                                icon={tab === "books" ? BookOpen : Mic}
                                headingLevel="h3"
                                title={ts("empty")}
                                body={canManage ? ts("emptyBody") : undefined}
                            />
                        ) : undefined
                    }
                    table={
                        <Table>
                            <caption className="sr-only">
                                {t(`tabs.${tab}`)}
                            </caption>
                            <TableHeader>
                                <TableRow>
                                    <TableHead scope="col">
                                        {ts("fields.title")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {ts("columns.by")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {ts("columns.date")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {tc("status")}
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {rows.map((r) => (
                                    <TableRow key={r.id} data-resource>
                                        <th
                                            scope="row"
                                            className="px-4 py-2 text-left align-middle font-normal"
                                        >
                                            {title(r)}
                                        </th>
                                        <TableCell>{r.by}</TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {r.date}
                                        </TableCell>
                                        <TableCell>{status(r)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    }
                    cards={
                        <RowCards>
                            {rows.map((r) => (
                                <RowCard key={r.id}>
                                    <div
                                        data-resource
                                        className="flex flex-col gap-2"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            {title(r)}
                                            {status(r)}
                                        </div>
                                        <p className="text-ink-muted text-sm">
                                            {r.by} · {r.date}
                                        </p>
                                    </div>
                                </RowCard>
                            ))}
                        </RowCards>
                    }
                />
            </TabPanel>
        </div>
    );
}
