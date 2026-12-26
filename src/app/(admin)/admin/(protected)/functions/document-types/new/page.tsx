import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { DOCUMENT_PARTS } from "@/lib/validation/documents";
import { DocumentTypeForm } from "../DocumentTypeForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("DocumentTypes");
    return { title: t("addTitle") };
}

/** Add a document type (documents.manage). ?part= picks the part to start with. */
export default async function NewDocumentTypePage({
    searchParams,
}: PageProps<"/admin/functions/document-types/new">) {
    await requirePermission("documents.manage");
    const t = await getTranslations("DocumentTypes");
    const requested = (await searchParams).part;
    const part = DOCUMENT_PARTS.find((p) => p === requested) ?? "church";
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[
                    {
                        label: t("title"),
                        href: "/admin/functions/document-types",
                    },
                ]}
            />
            <FreshForm>
                <DocumentTypeForm
                    defaults={{
                        part,
                        nameEn: "",
                        nameVi: "",
                        sortOrder: "100",
                    }}
                />
            </FreshForm>
        </section>
    );
}
