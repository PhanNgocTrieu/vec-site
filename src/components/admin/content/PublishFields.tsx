"use client";

import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PUBLISH_MODES, type PublishMode } from "@/lib/content/publish";

/** Draft, publish now, or schedule (Vietnam time) for a content form. */
export function PublishFields({
    mode,
    modeField,
    atField,
    atError,
}: {
    mode: PublishMode;
    modeField: UseFormRegisterReturn;
    atField: UseFormRegisterReturn;
    atError?: string;
}) {
    const t = useTranslations("Content");
    return (
        <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">
                {t("publish.legend")}
            </legend>
            {PUBLISH_MODES.map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm">
                    <input
                        type="radio"
                        value={m}
                        className="accent-primary size-4"
                        {...modeField}
                    />
                    {t(`publish.modes.${m}`)}
                </label>
            ))}
            {mode === "at" && (
                <div className="flex max-w-xs flex-col gap-2 pl-6">
                    <Label htmlFor="publishAt">{t("publish.at")}</Label>
                    <Input
                        id="publishAt"
                        type="datetime-local"
                        className="h-10"
                        aria-invalid={atError ? true : undefined}
                        aria-describedby={
                            atError ? "publishAt-error" : undefined
                        }
                        {...atField}
                    />
                    {atError && (
                        <p
                            id="publishAt-error"
                            className="text-destructive text-sm"
                        >
                            {atError}
                        </p>
                    )}
                </div>
            )}
            <p className="text-muted-foreground text-sm">{t("publish.hint")}</p>
        </fieldset>
    );
}
