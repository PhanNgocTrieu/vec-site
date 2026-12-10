import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { EmptyState } from "@/components/admin/EmptyState";
import { getLocale, getTranslations } from "next-intl/server";
import { requireActiveUser } from "@/lib/auth/permissions";
import { formatMilestoneDate } from "@/lib/members/milestone-date";
import { myMilestones } from "@/lib/members/my-milestones";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MyMilestones");
    return { title: t("title") };
}

/**
 * My milestones (004 US4 v1.5, plan D32): every active user reads the milestones on their
 * own record. Read only: the Head Unit and Core Team mark them.
 */
export default async function MyMilestonesPage() {
    await requireActiveUser();
    const t = await getTranslations("MyMilestones");
    const locale = await getLocale();

    const supabase = await createClient();
    const [meResult, milestones] = await Promise.all([
        supabase.rpc("my_person_id"),
        myMilestones(supabase),
    ]);
    if (meResult.error) throw meResult.error;

    return (
        <section className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            {milestones.length === 0 ? (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState
                        title={meResult.data ? t("empty") : t("notLinked")}
                    />
                </div>
            ) : (
                <ol className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                    {milestones.map((m) => (
                        <li
                            key={m.id}
                            data-my-milestone
                            className="flex flex-col gap-0.5 p-3 text-sm"
                        >
                            <p>
                                <span className="font-medium tabular-nums">
                                    {formatMilestoneDate(
                                        m.occurredOn,
                                        m.precision,
                                    )}
                                </span>
                                {" · "}
                                <span>
                                    {locale === "vi" ? m.nameVi : m.nameEn}
                                </span>
                            </p>
                            {m.note && (
                                <p className="text-muted-foreground">
                                    {m.note}
                                </p>
                            )}
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
