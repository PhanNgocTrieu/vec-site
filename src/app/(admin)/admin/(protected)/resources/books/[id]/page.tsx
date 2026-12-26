import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirePermission } from "@/lib/auth/permissions";
import { publishDefaults, publishState } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import { deleteBook } from "../../actions";
import { BookForm } from "../../BookForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Books");
    return { title: t("detailTitle") };
}

/** One book: change it or delete it with its PDF (content.manage). */
export default async function BookPage({
    params,
}: PageProps<"/admin/resources/books/[id]">) {
    await requirePermission("content.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Books");
    const tr = await getTranslations("Resources");
    const tc = await getTranslations("Content");

    const supabase = await createClient();
    const { data: b, error } = await supabase
        .from("books")
        .select(
            "id, title, author, description_en, description_vi, link_url, file_path, file_name, publish_at",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!b) notFound();
    const state = publishState(b.publish_at);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={b.title}
                crumbs={[
                    { label: tr("title"), href: "/admin/resources?tab=books" },
                ]}
                meta={
                    <StatusBadge
                        domain="publish"
                        status={state}
                        label={tc(`states.${state}`)}
                    />
                }
            />
            <FreshForm>
                <BookForm
                    bookId={b.id}
                    defaults={{
                        title: b.title,
                        author: b.author ?? "",
                        descriptionEn: b.description_en ?? "",
                        descriptionVi: b.description_vi ?? "",
                        linkUrl: b.link_url ?? "",
                        filePath: b.file_path,
                        fileName: b.file_name,
                        ...publishDefaults(b.publish_at),
                    }}
                />
            </FreshForm>
            <section
                aria-labelledby="delete-book"
                className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="delete-book"
                    className="text-heading text-xl font-semibold"
                >
                    {t("deleteHeading")}
                </h2>
                <ConfirmDelete
                    action={deleteBook.bind(null, b.id)}
                    doneHref="/admin/resources?tab=books&done=deleted"
                    buttonLabel={tc("delete")}
                    title={tc("confirmTitle", { title: b.title })}
                    text={tc("confirmText")}
                    confirm={tc("delete")}
                    cancel={tc("cancel")}
                    errors={{
                        notFound: tc("errors.notFound"),
                        failed: tc("errors.failed"),
                    }}
                    size="lg"
                />
            </section>
        </section>
    );
}
