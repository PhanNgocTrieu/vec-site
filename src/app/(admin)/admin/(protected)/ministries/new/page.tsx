import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { departmentChoices } from "../data";
import { MinistryForm } from "../MinistryForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Ministries");
    return { title: t("addTitle") };
}

/** Add a ministry (content.manage); it starts as a draft. */
export default async function NewMinistryPage() {
    await requirePermission("content.manage");
    const t = await getTranslations("Ministries");
    const departments = await departmentChoices(
        await createClient(),
        await getLocale(),
    );
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[{ label: t("title"), href: "/admin/ministries" }]}
            />
            <FreshForm>
                <MinistryForm
                    departments={departments}
                    defaults={{
                        nameEn: "",
                        nameVi: "",
                        descriptionEn: "",
                        descriptionVi: "",
                        imagePath: null,
                        groupId: "",
                        sortOrder: "100",
                        publishMode: "draft",
                        publishAt: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
