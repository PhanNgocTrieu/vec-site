import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { RequestForm } from "../RequestForm";
import { groupNames } from "../data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.requests");
    return { title: t("newTitle") };
}

/** Send an expense request (006 US7, expense_requests.create). */
export default async function NewRequestPage() {
    const user = await requirePermission("expense_requests.create");
    const t = await getTranslations("Finance.requests");
    const locale = await getLocale();
    const { options } = await groupNames(user, locale);
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("newTitle")}
                description={t("newIntro")}
                crumbs={[{ label: t("title"), href: "/admin/invoices" }]}
            />
            <FreshForm>
                <RequestForm groups={options} />
            </FreshForm>
        </section>
    );
}
