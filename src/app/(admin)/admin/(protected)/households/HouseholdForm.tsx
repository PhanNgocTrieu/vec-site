"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChangeRequestResult } from "@/lib/members/change-requests";
import {
    HOUSEHOLD_ADDRESS_MAX,
    HOUSEHOLD_NAME_MAX,
    householdSchema,
    type HouseholdInput,
} from "@/lib/validation/household";
import { requestHouseholdChange } from "./actions";

/**
 * The name and shared address of a household (004 US3), with the hint for each. Shared
 * by the change form below and the new household form.
 */
export function HouseholdFields({
    register,
    errors,
}: {
    register: ReturnType<typeof useForm<HouseholdInput>>["register"];
    errors: ReturnType<typeof useForm<HouseholdInput>>["formState"]["errors"];
}) {
    const t = useTranslations("Households");
    const field = (name: keyof HouseholdInput, maxLength: number) => {
        const message = errors[name]?.message;
        const ids = [`${name}-hint`, message && `${name}-error`]
            .filter(Boolean)
            .join(" ");
        return (
            <div className="flex flex-col gap-2">
                <Label htmlFor={name}>{t(`fields.${name}`)}</Label>
                <Input
                    id={name}
                    maxLength={maxLength}
                    className="h-10"
                    {...(message ? { "aria-invalid": true } : {})}
                    aria-describedby={ids}
                    {...register(name)}
                />
                <p
                    id={`${name}-hint`}
                    className="text-muted-foreground text-sm"
                >
                    {t(`${name}Hint`)}
                </p>
                {message && (
                    <p
                        id={`${name}-error`}
                        className="text-destructive text-sm"
                    >
                        {t(`errors.${message}`)}
                    </p>
                )}
            </div>
        );
    };
    return (
        <>
            {field("name", HOUSEHOLD_NAME_MAX)}
            {field("address", HOUSEHOLD_ADDRESS_MAX)}
        </>
    );
}

/**
 * Suggest a new name or shared address for a household (plan D31): sent as a change
 * request; the household changes once it is approved.
 */
export function HouseholdForm({
    householdId,
    version,
    defaults,
}: {
    householdId: string;
    version: number;
    defaults: HouseholdInput;
}) {
    const t = useTranslations("Households");
    const tr = useTranslations("ChangeRequests");
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<ChangeRequestResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors, isDirty },
        reset,
    } = useForm<HouseholdInput>({
        resolver: zodResolver(householdSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await requestHouseholdChange(
                householdId,
                version,
                values,
            );
            setResult(res);
            if (res.ok) reset(values);
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("editForm")}
            className="flex max-w-xl flex-col gap-4"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {tr(`errors.${result.error}`)}
                </p>
            )}
            {result?.ok && !isDirty && (
                <p
                    role="status"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {tr("sent")}
                </p>
            )}
            <HouseholdFields register={register} errors={errors} />
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {tr("send")}
                </Button>
            </div>
        </form>
    );
}
