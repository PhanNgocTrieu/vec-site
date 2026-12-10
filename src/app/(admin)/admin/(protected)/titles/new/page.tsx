import { PageHeader } from "@/components/admin/PageHeader";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";
import { TitleForm } from "../TitleForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export default async function NewTitlePage() {
    await requirePermission("titles.manage");
    const t = await getTranslations("Titles");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("newTitle")}
                crumbs={[{ label: t("title"), href: "/admin/titles" }]}
                description={t("noAccess")}
            />
            <TitleForm />
        </section>
    );
}
