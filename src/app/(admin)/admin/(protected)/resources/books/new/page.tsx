import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { BookForm } from "../../BookForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Books");
    return { title: t("addTitle") };
}

/** Add a book (content.manage); it starts as a draft. */
export default async function NewBookPage() {
    await requirePermission("content.manage");
    const t = await getTranslations("Books");
    const tr = await getTranslations("Resources");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[
                    { label: tr("title"), href: "/admin/resources?tab=books" },
                ]}
            />
            <FreshForm>
                <BookForm
                    defaults={{
                        title: "",
                        author: "",
                        descriptionEn: "",
                        descriptionVi: "",
                        linkUrl: "",
                        filePath: null,
                        fileName: null,
                        publishMode: "draft",
                        publishAt: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
