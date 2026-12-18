"use client";

import { useTranslations } from "next-intl";
import type {
    Control,
    FieldPath,
    FieldValues,
    UseFormRegisterReturn,
} from "react-hook-form";
import { DateTimeField } from "@/components/admin/DateTimeFields";
import { Label } from "@/components/ui/label";
import { PUBLISH_MODES, type PublishMode } from "@/lib/content/publish";

/** Draft, publish now, or schedule (Vietnam time) for a content form. */
export function PublishFields<
    T extends FieldValues,
    R extends FieldValues = T,
>({
    mode,
    modeField,
    control,
    atError,
}: {
    mode: PublishMode;
    modeField: UseFormRegisterReturn;
    /** The form's control; its "publishAt" field holds the scheduled time. */
    control: Control<T, unknown, R>;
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
                <div className="flex flex-col gap-2 pl-6">
                    <Label htmlFor="publishAt">{t("publish.at")}</Label>
                    <DateTimeField
                        control={control}
                        name={"publishAt" as FieldPath<T>}
                        id="publishAt"
                        label={t("publish.at")}
                        aria-invalid={atError ? true : undefined}
                        aria-describedby={
                            atError ? "publishAt-error" : undefined
                        }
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
