"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    HOUSEHOLD_ADDRESS_MAX,
    HOUSEHOLD_NAME_MAX,
    householdSchema,
    type HouseholdInput,
} from "@/lib/validation/household";
import {
    createHousehold,
    updateHousehold,
    type HouseholdActionResult,
} from "./actions";

/**
 * Create a household (no householdId: then opens it to add people) or change its name
 * and shared address.
 */
export function HouseholdForm({
    householdId,
    defaults = { name: "", address: "" },
}: {
    householdId?: string;
    defaults?: HouseholdInput;
}) {
    const t = useTranslations("Households");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<HouseholdActionResult | null>(null);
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
            const res = householdId
                ? await updateHousehold(householdId, values)
                : await createHousehold(values);
            setResult(res);
            if (!res.ok) return;
            if (householdId) {
                reset(values);
                router.refresh();
            } else {
                router.push(`/admin/households/${res.id}`);
            }
        });
    });

    const field = (
        name: keyof HouseholdInput,
        maxLength: number,
        hint?: string,
    ) => {
        const message = errors[name]?.message;
        const ids = [hint && `${name}-hint`, message && `${name}-error`]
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
                    {...(ids ? { "aria-describedby": ids } : {})}
                    {...register(name)}
                />
                {hint && (
                    <p
                        id={`${name}-hint`}
                        className="text-muted-foreground text-sm"
                    >
                        {hint}
                    </p>
                )}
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
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={householdId ? t("editForm") : t("addTitle")}
            className="flex max-w-xl flex-col gap-4"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            {result?.ok && householdId && !isDirty && (
                <p
                    aria-live="polite"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            {field("name", HOUSEHOLD_NAME_MAX, t("nameHint"))}
            {field("address", HOUSEHOLD_ADDRESS_MAX, t("addressHint"))}
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {householdId ? t("save") : t("create")}
                </Button>
            </div>
        </form>
    );
}
