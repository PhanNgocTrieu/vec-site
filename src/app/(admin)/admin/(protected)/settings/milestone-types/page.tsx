import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { MilestoneTypeForm, MilestoneTypeRow } from "./MilestoneTypeForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MilestoneTypes");
    return { title: t("title") };
}

/** Milestone types: add, rename, archive (milestone_types.manage: shared configuration, 004 plan D23). */
export default async function MilestoneTypesPage() {
    await requirePermission("milestone_types.manage");
    const t = await getTranslations("MilestoneTypes");

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("milestone_types")
        .select("code, name_en, name_vi, archived_at")
        .order("sort_order")
        .order("name_en");
    if (error) throw error;
    // Types in use first, archived ones after.
    const list = [
        ...data.filter((m) => !m.archived_at),
        ...data.filter((m) => m.archived_at),
    ];

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />

            <ul className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                {list.map((m) => (
                    <li
                        key={m.code}
                        data-milestone-type
                        className="px-4 py-3 md:px-6"
                    >
                        <MilestoneTypeRow
                            code={m.code}
                            nameEn={m.name_en}
                            nameVi={m.name_vi}
                            archived={m.archived_at !== null}
                        />
                    </li>
                ))}
            </ul>

            <section
                aria-labelledby="add-type"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="add-type"
                    className="text-heading text-xl font-semibold"
                >
                    {t("addHeading")}
                </h2>
                <MilestoneTypeForm />
            </section>
        </div>
    );
}
