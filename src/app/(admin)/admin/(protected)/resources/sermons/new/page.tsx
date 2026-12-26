import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { SermonForm } from "../../SermonForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Sermons");
    return { title: t("addTitle") };
}

/** Add a sermon (content.manage); it starts as a draft. */
export default async function NewSermonPage() {
    await requirePermission("content.manage");
    const t = await getTranslations("Sermons");
    const tr = await getTranslations("Resources");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[
                    {
                        label: tr("title"),
                        href: "/admin/resources?tab=sermons",
                    },
                ]}
            />
            <FreshForm>
                <SermonForm
                    defaults={{
                        titleEn: "",
                        titleVi: "",
                        preacher: "",
                        preachedOn: "",
                        videoUrl: "",
                        audioUrl: "",
                        summaryEn: "",
                        summaryVi: "",
                        publishMode: "draft",
                        publishAt: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
