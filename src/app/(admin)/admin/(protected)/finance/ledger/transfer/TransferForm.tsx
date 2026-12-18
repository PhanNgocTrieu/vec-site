"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    NOTE_MAX,
    transferSchema,
    type TransferInput,
} from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import {
    FormAlert,
    SelectField,
    DateRow,
    TextField,
} from "../../settings/fields";
import { recordTransfer } from "../actions";

type Choice = { id: string; name: string };

const options = (list: Choice[]) =>
    list.map((o) => (
        <option key={o.id} value={o.id}>
            {o.name}
        </option>
    ));

/**
 * Move money between funds or money accounts (006 US4): for example cash paid into the
 * bank (same fund, two accounts) or money moved from one fund to another. Recorded as a
 * matching pair; voiding one side voids both.
 */
export function TransferForm({
    funds,
    accounts,
    defaults,
}: {
    funds: Choice[];
    accounts: Choice[];
    defaults: TransferInput;
}) {
    const t = useTranslations("Finance.ledger.transferForm");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        control,
        handleSubmit,
        getValues,
        formState: { errors },
    } = useForm<TransferInput, unknown, z.output<typeof transferSchema>>({
        resolver: zodResolver(transferSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit(() => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await recordTransfer(getValues());
                if (!res.ok) return setError(res.error);
                router.push(`/admin/finance/ledger?done=transferred`);
            } catch {
                setError("network");
            }
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-2xl flex-col gap-5"
        >
            <FormAlert error={error} />
            <DateRow
                id="occurredOn"
                label={t("date")}
                className="w-full sm:w-56"
                error={errors.occurredOn?.message}
                control={control}
                name="occurredOn"
            />
            <fieldset className="border-line rounded-card flex flex-col gap-4 border p-4">
                <legend className="px-1 text-sm font-semibold">
                    {t("from")}
                </legend>
                <SelectField
                    id="fromFundId"
                    label={t("fromFund")}
                    error={errors.fromFundId?.message}
                    registration={register("fromFundId")}
                >
                    {options(funds)}
                </SelectField>
                <SelectField
                    id="fromAccountId"
                    label={t("fromAccount")}
                    error={errors.fromAccountId?.message}
                    registration={register("fromAccountId")}
                >
                    {options(accounts)}
                </SelectField>
            </fieldset>
            <fieldset className="border-line rounded-card flex flex-col gap-4 border p-4">
                <legend className="px-1 text-sm font-semibold">
                    {t("to")}
                </legend>
                <SelectField
                    id="toFundId"
                    label={t("toFund")}
                    error={errors.toFundId?.message}
                    registration={register("toFundId")}
                >
                    {options(funds)}
                </SelectField>
                <SelectField
                    id="toAccountId"
                    label={t("toAccount")}
                    error={errors.toAccountId?.message}
                    registration={register("toAccountId")}
                >
                    {options(accounts)}
                </SelectField>
            </fieldset>
            <TextField
                id="amount"
                inputMode="numeric"
                autoComplete="off"
                label={t("amount")}
                hint={t("amountHint")}
                className="tabular h-10 w-full sm:w-64"
                error={errors.amount?.message}
                registration={register("amount")}
            />
            <div className="flex flex-col gap-2">
                <Label htmlFor="description">{t("description")}</Label>
                <textarea
                    id="description"
                    rows={2}
                    maxLength={NOTE_MAX}
                    className={cn(NATIVE_FIELD, "py-2")}
                    {...register("description")}
                />
            </div>
            <Button
                type="submit"
                className="h-10 self-start px-5"
                pending={pending}
            >
                {t("submit")}
            </Button>
        </form>
    );
}
