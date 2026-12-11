"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print window, where "Save as PDF" makes the PDF (plan D17). */
export function PrintButton({ label }: { label: string }) {
    return (
        <Button
            type="button"
            className="h-10 px-4"
            onClick={() => window.print()}
        >
            <Printer aria-hidden />
            {label}
        </Button>
    );
}
