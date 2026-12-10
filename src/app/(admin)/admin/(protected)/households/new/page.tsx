import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";
import { NewHouseholdForm } from "./NewHouseholdForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Households");
    return { title: t("addTitle") };
}

/**
 * Suggest a new household (member_changes.request, 004 US3, plan D31): its first person,
 * their relation, the name and shared address, sent for approval.
 */
export default async function NewHouseholdPage() {
    await requirePermission("member_changes.request");
    const t = await getTranslations("Households");
    const tMembers = await getTranslations("Members");

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[
                    { label: tMembers("title"), href: "/admin/people" },
                    { label: t("title"), href: "/admin/households" },
                ]}
                description={t("addIntro")}
            />
            <NewHouseholdForm />
        </section>
    );
}
