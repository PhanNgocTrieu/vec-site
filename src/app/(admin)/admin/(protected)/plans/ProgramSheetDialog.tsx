"use client";

import { FileText, ImageDown, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

/**
 * The "View program" popup on a program page: the program sheet (rendered on the server and
 * passed in as `children`), with buttons to download it as an image (PNG) or to open the print
 * page, where the browser's "Save as PDF" makes the PDF. Everyone who sees the program.
 */
export function ProgramSheetDialog({
    planId,
    children,
}: {
    planId: string;
    children: ReactNode;
}) {
    const t = useTranslations("Plans");
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button type="button" variant="outline" data-sheet-open>
                    <FileText aria-hidden />
                    {t("sheet.open")}
                </Button>
            </DialogTrigger>
            <DialogContent
                className="max-w-3xl"
                closeLabel={t("chart.details.close")}
            >
                <DialogHeader>
                    <DialogTitle className="sr-only">
                        {t("sheet.heading")}
                    </DialogTitle>
                </DialogHeader>
                {children}
                <DialogFooter className="flex-wrap gap-2">
                    <Button asChild variant="outline">
                        <a href={`/admin/plans/${planId}/image`} download>
                            <ImageDown aria-hidden />
                            {t("sheet.image")}
                        </a>
                    </Button>
                    <Button asChild>
                        <a
                            href={`/admin/plans/${planId}/print`}
                            target="_blank"
                            rel="noopener"
                        >
                            <Printer aria-hidden />
                            {t("sheet.pdf")}
                        </a>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
