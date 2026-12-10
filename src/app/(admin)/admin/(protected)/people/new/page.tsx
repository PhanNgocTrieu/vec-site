import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { can, requirePermission } from "@/lib/auth/permissions";
import { emptyPerson } from "@/lib/validation/person";
import { PersonForm } from "../PersonForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Members");
    return { title: t("addTitle") };
}

/** Add a person (members.create: Secretary, System admin; 004 US2). */
export default async function NewPersonPage() {
    const user = await requirePermission("members.create");
    const t = await getTranslations("Members");

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href="/admin/people"
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToList")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("addTitle")}
                </h1>
                <p className="text-muted-foreground text-sm">
                    {t("requiredHint")}
                </p>
            </div>
            <PersonForm
                defaults={emptyPerson()}
                canMarkMilestones={can(user, "milestones.manage")}
            />
        </section>
    );
}
