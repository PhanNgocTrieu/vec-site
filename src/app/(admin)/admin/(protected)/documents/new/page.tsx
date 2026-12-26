import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { DOCUMENT_PARTS } from "@/lib/validation/documents";
import { documentGroups, documentTypeChoices } from "../data";
import { DocumentForm } from "../DocumentForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Documents");
    return { title: t("uploadTitle") };
}

/** Upload a document (documents.manage). ?part= picks the part to start with. */
export default async function NewDocumentPage({
    searchParams,
}: PageProps<"/admin/documents/new">) {
    await requirePermission("documents.manage");
    const t = await getTranslations("Documents");
    const locale = await getLocale();
    const requested = (await searchParams).part;
    const part = DOCUMENT_PARTS.find((p) => p === requested) ?? "church";
    const supabase = await createClient();
    const [groups, types] = await Promise.all([
        documentGroups(supabase, locale),
        documentTypeChoices(supabase, locale),
    ]);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("uploadTitle")}
                crumbs={[
                    {
                        label: t("title"),
                        href: `/admin/documents?part=${part}`,
                    },
                ]}
                description={t("uploadIntro")}
            />
            <FreshForm>
                <DocumentForm
                    groups={groups}
                    types={types}
                    defaults={{
                        part,
                        typeId: "",
                        title: "",
                        description: "",
                        documentDate: "",
                        groupId: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
