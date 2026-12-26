import { FreshForm } from "@/components/admin/FreshForm";
import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";
import { emptyPerson } from "@/lib/validation/person";
import { PersonForm } from "../PersonForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("addTitle") };
}

/** Add a person (members.manage). */
export default async function NewPersonPage() {
    await requirePermission("members.manage");
    const t = await getTranslations("Members");

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[{ label: t("title"), href: "/admin/people" }]}
                description={t("requiredHint")}
            />
            <FreshForm>
                <PersonForm defaults={emptyPerson()} />
            </FreshForm>
        </section>
    );
}
