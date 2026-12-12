import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { NewcomerEditForm } from "./NewcomerEditForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Newcomers");
    return { title: t("editHeading") };
}

/** The Secretary corrects a newcomer's details (spec v0.9 US2, plan D19). */
export default async function EditNewcomerPage({
    params,
}: PageProps<"/admin/newcomers/[id]">) {
    await requirePermission("newcomers.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Newcomers");

    const supabase = await createClient();
    const { data: newcomer, error } = await supabase
        .from("newcomers")
        .select("id, full_name, phone, email, note, version")
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!newcomer) notFound();

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editTitle", { name: newcomer.full_name })}
                crumbs={[{ label: t("title"), href: "/admin/newcomers" }]}
            />
            <NewcomerEditForm
                id={newcomer.id}
                version={newcomer.version}
                defaults={{
                    fullName: newcomer.full_name,
                    phone: newcomer.phone ?? "",
                    email: newcomer.email ?? "",
                    note: newcomer.note ?? "",
                }}
            />
        </section>
    );
}
