import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { DocumentPart } from "@/lib/validation/documents";
import { deleteDocument } from "../actions";
import {
    DOCUMENT_COLUMNS,
    documentGroups,
    documentTypeChoices,
    fileSize,
    pickName,
} from "../data";
import { DocumentForm } from "../DocumentForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Documents");
    return { title: t("detailTitle") };
}

/**
 * One document: its details and the download (documents.view); documents.manage changes
 * the details or deletes it with its file.
 */
export default async function DocumentPage({
    params,
}: PageProps<"/admin/documents/[id]">) {
    const user = await requirePermission("documents.view");
    const canManage = can(user, "documents.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Documents");
    const locale = await getLocale();
    const format = await getFormatter();

    const supabase = await createClient();
    const [{ data: doc, error }, groups, types] = await Promise.all([
        supabase
            .from("documents")
            .select(DOCUMENT_COLUMNS)
            .eq("id", id)
            .maybeSingle(),
        canManage ? documentGroups(supabase, locale) : [],
        canManage ? documentTypeChoices(supabase, locale) : [],
    ]);
    if (error) throw error;
    if (!doc) notFound();
    const part = doc.part as DocumentPart;

    const details: [string, string][] = [
        [t("fields.part"), t(`parts.${part}`)],
        [
            t("fields.category"),
            doc.document_types ? pickName(doc.document_types, locale) : "",
        ],
        [
            t("fields.documentDate"),
            doc.document_date
                ? format.dateTime(new Date(`${doc.document_date}T00:00:00Z`), {
                      dateStyle: "long",
                      timeZone: "UTC",
                  })
                : "—",
        ],
        [t("fields.group"), doc.groups ? pickName(doc.groups, locale) : "—"],
        [
            t("fileColumn"),
            `${doc.file_name} · ${fileSize(doc.file_size, locale)}`,
        ],
    ];

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={doc.title}
                crumbs={[
                    {
                        label: t("title"),
                        href: `/admin/documents?part=${part}`,
                    },
                ]}
                actions={
                    <Button asChild>
                        <a href={`/admin/documents/${doc.id}/file`}>
                            <Download aria-hidden />
                            {t("download")}
                        </a>
                    </Button>
                }
            />
            {canManage ? (
                <>
                    <p className="text-ink-muted text-sm break-all">
                        {details[4][1]}
                    </p>
                    <FreshForm>
                        <DocumentForm
                            documentId={doc.id}
                            groups={groups}
                            types={types}
                            defaults={{
                                part,
                                typeId: doc.type_id,
                                title: doc.title,
                                description: doc.description ?? "",
                                documentDate: doc.document_date ?? "",
                                groupId: doc.group_id ?? "",
                            }}
                        />
                    </FreshForm>
                    <section
                        aria-labelledby="delete-document"
                        className="border-line bg-surface rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
                    >
                        <h2
                            id="delete-document"
                            className="text-heading text-xl font-semibold"
                        >
                            {t("deleteHeading")}
                        </h2>
                        <p className="text-ink-muted text-sm">
                            {t("deleteHint")}
                        </p>
                        <ConfirmDelete
                            action={deleteDocument.bind(null, doc.id)}
                            doneHref={`/admin/documents?part=${part}&done=deleted`}
                            buttonLabel={t("delete")}
                            title={t("confirmTitle", { title: doc.title })}
                            text={t("confirmText")}
                            confirm={t("delete")}
                            cancel={t("cancel")}
                            errors={{
                                notFound: t("errors.notFound"),
                                failed: t("errors.failed"),
                            }}
                            size="lg"
                        />
                    </section>
                </>
            ) : (
                <div className="border-line bg-surface rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6">
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                        {details.map(([label, value]) => (
                            <div key={label} className="contents">
                                <dt className="text-ink-muted">{label}</dt>
                                <dd className="break-words">{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {doc.description && (
                        <p className="text-sm whitespace-pre-line">
                            {doc.description}
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}
