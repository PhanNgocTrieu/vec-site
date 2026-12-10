"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
    ACCOUNT_NAME_MAX,
    moneyAccountSchema,
    type MoneyAccountInput,
} from "@/lib/validation/finance";
import { saveMoneyAccount } from "./actions";
import { FormAlert, SelectField, TextField } from "./fields";

/**
 * Add a money account or edit one (006 US1, plan D11). A bank account keeps only its
 * bank name and the last four digits; the full number is never asked for. The kind is
 * chosen once.
 */
export function AccountForm({
    accountId,
    defaults = { kind: "cash", name: "", bankName: "", accountLast4: "" },
}: {
    accountId?: string;
    defaults?: MoneyAccountInput;
}) {
    const t = useTranslations("Finance.settings.form");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        control,
        formState: { errors },
    } = useForm<MoneyAccountInput>({
        resolver: zodResolver(moneyAccountSchema),
        defaultValues: defaults,
    });
    const bank = useWatch({ control, name: "kind" }) === "bank";

    const onSubmit = handleSubmit((values) => {
        setError(null);
        startTransition(async () => {
            const res = await saveMoneyAccount(accountId ?? null, values);
            if (!res.ok) return setError(res.error);
            router.push(
                `/admin/finance/settings?done=${accountId ? "accountSaved" : "accountAdded"}`,
            );
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-xl flex-col gap-6"
        >
            <FormAlert error={error} />
            {accountId ? (
                <p className="text-sm">
                    <span className="text-muted-foreground">{t("kind")}: </span>
                    <span className="font-medium">
                        {t(`kinds.${defaults.kind}`)}
                    </span>
                </p>
            ) : (
                <SelectField
                    id="kind"
                    label={t("kind")}
                    className="w-full sm:w-64"
                    registration={register("kind")}
                >
                    <option value="cash">{t("kinds.cash")}</option>
                    <option value="bank">{t("kinds.bank")}</option>
                </SelectField>
            )}
            <TextField
                id="name"
                label={t("accountName")}
                hint={t("accountNameHint")}
                maxLength={ACCOUNT_NAME_MAX}
                error={errors.name?.message}
                registration={register("name")}
            />
            {bank && (
                <>
                    <TextField
                        id="bankName"
                        label={t("bankName")}
                        maxLength={ACCOUNT_NAME_MAX}
                        error={errors.bankName?.message}
                        registration={register("bankName")}
                    />
                    <TextField
                        id="accountLast4"
                        label={t("accountLast4")}
                        hint={t("accountLast4Hint")}
                        inputMode="numeric"
                        maxLength={4}
                        className="h-10 w-32"
                        error={errors.accountLast4?.message}
                        registration={register("accountLast4")}
                    />
                </>
            )}
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    pending={pending}
                >
                    {pending ? t("saving") : accountId ? t("save") : t("add")}
                </Button>
            </div>
        </form>
    );
}
