"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { formatVnd, parseVnd } from "@/lib/finance/money";
import {
    NOTE_MAX,
    SERVICE_NAME_MAX,
    offeringCountSchema,
    type OfferingCountInput,
} from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import { FormAlert, TextField } from "../settings/fields";
import { saveCount } from "./actions";

type Fund = { id: string; name: string };

/**
 * An offering count on a phone (006 US2, ui-system layout I): one column, the total and
 * the main 48px button stuck to the bottom. One total per fund, the offering fund first
 * (plan D9). Saved lines can change fund or amount but are never removed (plan D4); new
 * lines can be removed before saving. On a network error, everything typed stays.
 */
export function CountForm({
    funds,
    countId,
    version,
    defaults,
}: {
    funds: Fund[];
    countId?: string;
    version?: number;
    defaults: OfferingCountInput;
}) {
    const t = useTranslations("Finance.counts.form");
    const tErrors = useTranslations("Finance.errors");
    const locale = useLocale();
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        control,
        getValues,
        formState: { errors },
    } = useForm<
        OfferingCountInput,
        unknown,
        z.output<typeof offeringCountSchema>
    >({
        resolver: zodResolver(offeringCountSchema),
        defaultValues: defaults,
    });
    const { fields, append, remove } = useFieldArray({
        control,
        name: "lines",
    });
    const lines = useWatch({ control, name: "lines" });
    const total = (lines ?? []).reduce(
        (sum, l) => sum + (parseVnd(l?.amount ?? "") ?? 0),
        0,
    );
    const unusedFund = funds.find(
        (f) => !(lines ?? []).some((l) => l?.fundId === f.id),
    );

    const onSubmit = handleSubmit(() => {
        setError(null);
        startTransition(async () => {
            try {
                // What was typed, checked again by the action.
                const res = await saveCount(
                    countId ?? null,
                    getValues(),
                    version,
                );
                if (!res.ok) return setError(res.error);
                router.push(
                    `/admin/finance/counts/${res.value}?done=${countId ? "saved" : "added"}`,
                );
            } catch {
                setError("network");
            }
        });
    });

    const lineError = (i: number) =>
        errors.lines?.[i]?.amount?.message ??
        errors.lines?.[i]?.fundId?.message;

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex flex-col gap-6 pb-28"
        >
            <FormAlert error={error} />
            <TextField
                id="serviceDate"
                type="date"
                label={t("serviceDate")}
                className="h-12 w-full sm:w-56"
                error={errors.serviceDate?.message}
                registration={register("serviceDate")}
            />
            <TextField
                id="serviceName"
                label={t("serviceName")}
                hint={t("serviceNameHint")}
                maxLength={SERVICE_NAME_MAX}
                className="h-12"
                error={errors.serviceName?.message}
                registration={register("serviceName")}
            />

            <fieldset className="flex flex-col gap-4">
                <legend className="mb-2 text-sm font-medium">
                    {t("amounts")}
                </legend>
                {fields.map((field, i) => (
                    <div
                        key={field.id}
                        className="border-line bg-surface rounded-card flex flex-col gap-3 border p-4"
                        data-line={i}
                    >
                        <div className="flex items-end gap-2">
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                <Label htmlFor={`lines.${i}.fundId`}>
                                    {t("fund")}
                                </Label>
                                <select
                                    id={`lines.${i}.fundId`}
                                    className={cn(NATIVE_FIELD, "h-12 w-full")}
                                    {...register(`lines.${i}.fundId`)}
                                >
                                    {funds.map((f) => (
                                        <option key={f.id} value={f.id}>
                                            {f.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {!field.fromFundId && fields.length > 1 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="size-12"
                                    aria-label={t("removeLine", { n: i + 1 })}
                                    onClick={() => remove(i)}
                                >
                                    <X aria-hidden />
                                </Button>
                            )}
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={`lines.${i}.amount`}>
                                {t("amount")}
                            </Label>
                            <input
                                id={`lines.${i}.amount`}
                                inputMode="numeric"
                                autoComplete="off"
                                className={cn(
                                    NATIVE_FIELD,
                                    "tabular h-12 w-full text-lg",
                                )}
                                aria-invalid={lineError(i) ? true : undefined}
                                aria-describedby={
                                    lineError(i)
                                        ? `lines.${i}.error`
                                        : `lines.${i}.hint`
                                }
                                {...register(`lines.${i}.amount`)}
                            />
                            {lineError(i) ? (
                                <p
                                    id={`lines.${i}.error`}
                                    className="text-destructive text-sm"
                                >
                                    {tErrors(lineError(i)!)}
                                </p>
                            ) : (
                                <p
                                    id={`lines.${i}.hint`}
                                    className="text-muted-foreground text-sm"
                                >
                                    {t("amountHint")}
                                </p>
                            )}
                        </div>
                    </div>
                ))}
                {errors.lines?.root?.message && (
                    <p className="text-destructive text-sm">
                        {tErrors(errors.lines.root.message)}
                    </p>
                )}
                {unusedFund && (
                    <Button
                        type="button"
                        variant="outline"
                        className="h-12 self-start px-4"
                        onClick={() =>
                            append({ fundId: unusedFund.id, amount: "" })
                        }
                    >
                        <Plus aria-hidden />
                        {t("addLine")}
                    </Button>
                )}
            </fieldset>

            <div className="flex flex-col gap-2">
                <Label htmlFor="note">{t("note")}</Label>
                <textarea
                    id="note"
                    rows={3}
                    maxLength={NOTE_MAX}
                    className={cn(NATIVE_FIELD, "py-2")}
                    {...register("note")}
                />
            </div>

            {/* Layout I: the total and the main button stay at the bottom of the screen. */}
            <div className="border-line bg-surface fixed inset-x-0 bottom-0 z-20 border-t px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] lg:left-[16.25rem]">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
                    <p className="flex flex-col">
                        <span className="text-ink-muted text-sm">
                            {t("total")}
                        </span>
                        <span
                            className="tabular text-heading text-xl font-semibold"
                            aria-live="polite"
                        >
                            {formatVnd(total, locale)}
                        </span>
                    </p>
                    <Button
                        type="submit"
                        className="h-12 px-6 text-base"
                        pending={pending}
                    >
                        {pending
                            ? t("saving")
                            : countId
                              ? t("save")
                              : t("send")}
                    </Button>
                </div>
            </div>
        </form>
    );
}
