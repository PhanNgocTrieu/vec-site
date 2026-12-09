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
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-muted-foreground max-w-prose text-sm">
                    {t("intro")}
                </p>
            </div>

            <ul className="flex flex-col divide-y rounded-lg border">
                {list.map((m) => (
                    <li key={m.code} data-milestone-type className="p-3">
                        <MilestoneTypeRow
                            code={m.code}
                            nameEn={m.name_en}
                            nameVi={m.name_vi}
                            archived={m.archived_at !== null}
                        />
                    </li>
                ))}
            </ul>

            <section aria-labelledby="add-type" className="flex flex-col gap-3">
                <h2 id="add-type" className="text-lg font-semibold">
                    {t("addHeading")}
                </h2>
                <MilestoneTypeForm />
            </section>
        </section>
    );
}
