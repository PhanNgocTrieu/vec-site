import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { StartDateForm } from "./StartDateForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Attendance.settings");
    return { title: t("title") };
}

/** Attendance settings: the start date (005 spec US5, plan D10; System admin). */
export default async function AttendanceSettingsPage() {
    await requirePermission("attendance.configure");
    const t = await getTranslations("Attendance.settings");

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("attendance_settings")
        .select("start_date")
        .single();
    if (error) throw error;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            <section
                aria-label={t("title")}
                className="border-line bg-surface shadow-card rounded-card flex max-w-2xl flex-col gap-4 border p-4 md:p-6"
            >
                <StartDateForm startDate={data.start_date} />
            </section>
        </div>
    );
}
