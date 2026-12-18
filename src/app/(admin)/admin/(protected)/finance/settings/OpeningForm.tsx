"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
    openingBalanceSchema,
    type OpeningBalanceInput,
} from "@/lib/validation/finance";
import { addOpeningBalance } from "./actions";
import { DateRow, FormAlert, SelectField, TextField } from "./fields";

type Option = { id: string; name: string };

/**
 * The amount a fund holds in one money account when the church starts using the ledger
 * (006 US1, plan D2): an "opening" entry, counted in every balance after that day.
 */
export function OpeningForm({
    funds,
    accounts,
    today,
}: {
    funds: Option[];
    accounts: Option[];
    today: string;
}) {
    const t = useTranslations("Finance.settings.form");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        control,
        handleSubmit,
        formState: { errors },
    } = useForm<
        OpeningBalanceInput,
        unknown,
        z.output<typeof openingBalanceSchema>
    >({
        resolver: zodResolver(openingBalanceSchema),
        defaultValues: {
            fundId: funds[0]?.id ?? "",
            accountId: accounts[0]?.id ?? "",
            occurredOn: today,
            amount: "",
        },
    });

    const onSubmit = handleSubmit((values) => {
        setError(null);
        startTransition(async () => {
            // The action checks the form again from what was typed.
            const res = await addOpeningBalance({
                ...values,
                amount: String(values.amount),
            });
            if (!res.ok) return setError(res.error);
            router.push("/admin/finance/settings?done=openingAdded");
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-xl flex-col gap-6"
        >
            <FormAlert error={error} />
            <SelectField
                id="fundId"
                label={t("fund")}
                error={errors.fundId?.message}
                registration={register("fundId")}
            >
                {funds.map((f) => (
                    <option key={f.id} value={f.id}>
                        {f.name}
                    </option>
                ))}
            </SelectField>
            <SelectField
                id="accountId"
                label={t("account")}
                error={errors.accountId?.message}
                registration={register("accountId")}
            >
                {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                        {a.name}
                    </option>
                ))}
            </SelectField>
            <DateRow
                id="occurredOn"
                label={t("occurredOn")}
                hint={t("openingDateHint")}
                className="w-full sm:w-56"
                error={errors.occurredOn?.message}
                control={control}
                name="occurredOn"
            />
            <TextField
                id="amount"
                label={t("amount")}
                hint={t("amountHint")}
                inputMode="numeric"
                autoComplete="off"
                className="h-10 w-56"
                error={errors.amount?.message}
                registration={register("amount")}
            />
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {pending ? t("saving") : t("add")}
                </Button>
            </div>
        </form>
    );
}
