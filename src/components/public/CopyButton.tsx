"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Copies one value (002 plan section 5). The result is announced in an aria-live region.
 * Without JavaScript the value stays on the page to copy by hand.
 */
export function CopyButton({ value, label }: { value: string; label: string }) {
    const t = useTranslations("Give");
    const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

    useEffect(() => {
        if (status === "idle") return;
        const timer = setTimeout(() => setStatus("idle"), 3000);
        return () => clearTimeout(timer);
    }, [status]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setStatus("copied");
        } catch {
            setStatus("failed");
        }
    }

    return (
        <span className="inline-flex items-center gap-2">
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={copy}
                aria-label={t("copyLabel", { field: label })}
            >
                {status === "copied" ? (
                    <Check aria-hidden="true" />
                ) : (
                    <Copy aria-hidden="true" />
                )}
                {t("copy")}
            </Button>
            <span aria-live="polite" className="text-sm">
                {status === "copied" && t("copied")}
                {status === "failed" && t("copyFailed")}
            </span>
        </span>
    );
}
