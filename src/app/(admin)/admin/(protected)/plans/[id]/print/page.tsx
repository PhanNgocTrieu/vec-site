import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { LandscapePrint } from "@/components/admin/LandscapePrint";
import { PrintButton } from "@/components/admin/PrintButton";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { ProgramSheet } from "../../ProgramSheet";
import { loadProgramSheet } from "../../sheet";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("sheet.heading") };
}

/**
 * The print page of a program sheet (plans.view): the browser's "Save as PDF" makes the PDF.
 * Printed on A4 landscape; the admin menu, header and the toolbar are hidden when printing.
 */
export default async function ProgramSheetPrintPage({
    params,
}: PageProps<"/admin/plans/[id]/print">) {
    await requirePermission("plans.view");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Plans");
    const sheet = await loadProgramSheet(
        await createClient(),
        id,
        await getLocale(),
    );
    if (!sheet) notFound();

    return (
        <div className="flex flex-col gap-6">
            <div
                data-print="hide"
                className="flex flex-wrap items-center justify-between gap-3"
            >
                <Button asChild variant="outline" className="h-10 px-4">
                    <Link href={`/admin/plans/${id}`}>
                        <ChevronLeft aria-hidden />
                        {t("sheet.back")}
                    </Link>
                </Button>
                <div className="flex flex-wrap items-center gap-3">
                    <p className="text-ink-muted text-sm">
                        {t("sheet.printHint")}
                    </p>
                    <PrintButton label={t("sheet.print")} />
                </div>
            </div>
            <LandscapePrint />
            <div className="bg-surface border-line rounded-card mx-auto w-full max-w-6xl border p-4 md:p-8 print:border-0 print:p-0">
                <ProgramSheet sheet={sheet} headingLevel="h1" />
            </div>
        </div>
    );
}
