import type { Metadata } from "next";
import Link from "next/link";
import { SlideMark } from "@/components/admin/TabMotion";
import { TabPanel } from "@/components/admin/TabPanel";
import { Suspense } from "react";
import { Download, FileText, Upload } from "lucide-react";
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DOCUMENT_PARTS, type DocumentPart } from "@/lib/validation/documents";
import {
    DOCUMENT_COLUMNS,
    documentTypeChoices,
    fileSize,
    pickName,
} from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Documents");
    return { title: t("title") };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Management → Documents (spec 3.2, decision 21): church documents and records, as
 * uploaded files with a category. documents.view reads and downloads; documents.manage
 * uploads, edits and deletes.
 */
export default async function DocumentsPage({
    searchParams,
}: PageProps<"/admin/documents">) {
    const user = await requirePermission("documents.view");
    const canManage = can(user, "documents.manage");
    const t = await getTranslations("Documents");
    const locale = await getLocale();
    const format = await getFormatter();
    const params = await searchParams;
    const part: DocumentPart =
        DOCUMENT_PARTS.find((p) => p === one(params.part)) ?? "church";
    const supabase = await createClient();
    const types = (await documentTypeChoices(supabase, locale)).filter(
        (c) => c.part === part,
    );
    const category = types.find((c) => c.value === one(params.category))?.value;

    let query = supabase
        .from("documents")
        .select(DOCUMENT_COLUMNS)
        .eq("part", part)
        .order("document_date", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
    if (category) query = query.eq("type_id", category);
    const { data, error } = await query;
    if (error) throw error;

    const date = (d: string | null) =>
        d
            ? format.dateTime(new Date(`${d}T00:00:00Z`), {
                  dateStyle: "medium",
                  timeZone: "UTC",
              })
            : "—";
    const href = (p: DocumentPart, c?: string) =>
        `/admin/documents?part=${p}${c ? `&category=${c}` : ""}`;
    const pill = (to: string, active: boolean, label: string) => (
        <Link
            key={to}
            href={to}
            aria-current={active ? "page" : undefined}
            className={cn(
                "relative isolate inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-medium transition-colors",
                active
                    ? "text-primary-foreground border-transparent"
                    : "border-line bg-surface text-ink hover:bg-muted",
            )}
        >
            {active && (
                <SlideMark className="bg-primary -inset-px -z-10 h-[calc(100%+2px)] w-[calc(100%+2px)] rounded-full" />
            )}
            {label}
        </Link>
    );
    const title = (d: (typeof data)[number]) => (
        <Link
            href={`/admin/documents/${d.id}`}
            className="text-heading font-semibold break-words underline-offset-4 hover:underline"
        >
            {d.title}
        </Link>
    );
    const download = (d: (typeof data)[number]) => (
        <Button asChild variant="outline" size="sm">
            <a
                href={`/admin/documents/${d.id}/file`}
                aria-label={t("downloadLabel", { title: d.title })}
            >
                <Download aria-hidden />
                {t("download")}
            </a>
        </Button>
    );
    const meta = (d: (typeof data)[number]) =>
        [
            d.document_types && pickName(d.document_types, locale),
            d.groups && pickName(d.groups, locale),
            `${d.file_name.split(".").pop()?.toUpperCase()} · ${fileSize(d.file_size, locale)}`,
        ]
            .filter(Boolean)
            .join(" · ");

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{ added: t("added"), deleted: t("deleted") }}
                />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canManage && (
                        <Button asChild>
                            <Link href={`/admin/documents/new?part=${part}`}>
                                <Upload aria-hidden />
                                {t("uploadButton")}
                            </Link>
                        </Button>
                    )
                }
            />
            <nav
                data-slide-group
                aria-label={t("partNav")}
                className="flex flex-wrap gap-2"
            >
                {DOCUMENT_PARTS.map((p) =>
                    pill(href(p), p === part, t(`parts.${p}`)),
                )}
            </nav>
            <nav
                data-slide-group
                aria-label={t("categoryNav")}
                className="flex flex-wrap gap-2"
            >
                {pill(href(part), !category, t("allCategories"))}
                {types.map((c) =>
                    pill(href(part, c.value), c.value === category, c.label),
                )}
            </nav>
            <TabPanel key={`${part}-${category ?? ""}`}>
                <DataTableCard
                    headingId="document-list"
                    title={t(`parts.${part}`)}
                    count={data.length}
                    empty={
                        data.length === 0 ? (
                            <EmptyState
                                icon={FileText}
                                headingLevel="h3"
                                title={t("empty")}
                                body={canManage ? t("emptyBody") : undefined}
                            />
                        ) : undefined
                    }
                    table={
                        <Table>
                            <caption className="sr-only">
                                {t(`parts.${part}`)}
                            </caption>
                            <TableHeader>
                                <TableRow>
                                    <TableHead scope="col">
                                        {t("fields.title")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {t("fields.category")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {t("fields.documentDate")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {t("fields.group")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        {t("fileColumn")}
                                    </TableHead>
                                    <TableHead scope="col">
                                        <span className="sr-only">
                                            {t("download")}
                                        </span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.map((d) => (
                                    <TableRow key={d.id} data-document>
                                        <th
                                            scope="row"
                                            className="px-4 py-2 text-left align-middle font-normal"
                                        >
                                            {title(d)}
                                        </th>
                                        <TableCell>
                                            {d.document_types &&
                                                pickName(
                                                    d.document_types,
                                                    locale,
                                                )}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {date(d.document_date)}
                                        </TableCell>
                                        <TableCell>
                                            {d.groups
                                                ? pickName(d.groups, locale)
                                                : "—"}
                                        </TableCell>
                                        <TableCell className="text-ink-muted whitespace-nowrap">
                                            {`${d.file_name.split(".").pop()?.toUpperCase()} · ${fileSize(d.file_size, locale)}`}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {download(d)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    }
                    cards={
                        <RowCards>
                            {data.map((d) => (
                                <RowCard key={d.id}>
                                    <div
                                        data-document
                                        className="flex flex-col gap-2"
                                    >
                                        {title(d)}
                                        <p className="text-ink-muted text-sm">
                                            {date(d.document_date)} · {meta(d)}
                                        </p>
                                        <div>{download(d)}</div>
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
