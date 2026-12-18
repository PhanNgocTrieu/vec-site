"use client";

import { useTranslations } from "next-intl";
import type {
    Control,
    FieldPath,
    FieldValues,
    UseFormRegisterReturn,
} from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { cn } from "@/lib/utils";

/** The form's error from the server, above the fields. */
export function FormAlert({ error }: { error?: string | null }) {
    const t = useTranslations("Finance.errors");
    if (!error) return null;
    return (
        <p
            role="alert"
            className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
        >
            {t(error)}
        </p>
    );
}

/** A labelled input with its hint and error (error: a key under Finance.errors). */
export function TextField({
    id,
    label,
    hint,
    error,
    registration,
    ...props
}: {
    id: string;
    label: string;
    hint?: string;
    error?: string;
    registration: UseFormRegisterReturn;
} & Omit<React.ComponentProps<"input">, "id">) {
    const t = useTranslations("Finance.errors");
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
        .filter(Boolean)
        .join(" ");
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                className="h-10"
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy || undefined}
                {...props}
                {...registration}
            />
            {hint && (
                <p id={`${id}-hint`} className="text-muted-foreground text-sm">
                    {hint}
                </p>
            )}
            {error && (
                <p id={`${id}-error`} className="text-destructive text-sm">
                    {t(error)}
                </p>
            )}
        </div>
    );
}

/** A labelled date (typed dd/mm/yyyy or picked on a calendar) with its hint and error. */
export function DateRow<T extends FieldValues, R extends FieldValues = T>({
    id,
    label,
    hint,
    error,
    control,
    name,
    className,
}: {
    id: string;
    label: string;
    hint?: string;
    error?: string;
    control: Control<T, unknown, R>;
    name: FieldPath<T>;
    className?: string;
}) {
    const t = useTranslations("Finance.errors");
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
        .filter(Boolean)
        .join(" ");
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <DateField
                control={control}
                name={name}
                id={id}
                label={label}
                className={className}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy || undefined}
            />
            {hint && (
                <p id={`${id}-hint`} className="text-muted-foreground text-sm">
                    {hint}
                </p>
            )}
            {error && (
                <p id={`${id}-error`} className="text-destructive text-sm">
                    {t(error)}
                </p>
            )}
        </div>
    );
}

/** A labelled native select with its error. */
export function SelectField({
    id,
    label,
    error,
    registration,
    children,
    className,
}: {
    id: string;
    label: string;
    error?: string;
    registration: UseFormRegisterReturn;
    children: React.ReactNode;
    className?: string;
}) {
    const t = useTranslations("Finance.errors");
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <select
                id={id}
                className={cn(NATIVE_FIELD, "h-10", className)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                {...registration}
            >
                {children}
            </select>
            {error && (
                <p id={`${id}-error`} className="text-destructive text-sm">
                    {t(error)}
                </p>
            )}
        </div>
    );
}
