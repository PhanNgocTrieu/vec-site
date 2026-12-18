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
import { FINANCE_FILE_ACCEPT } from "@/lib/finance/files";
import {
    NOTE_MAX,
    expenseRequestSchema,
    type ExpenseRequestInput,
} from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import { FormAlert, SelectField, TextField } from "../finance/settings/fields";
import { sendFinanceFile } from "@/lib/finance/upload-client";
import { attachQuote, prepareQuoteUpload, submitRequest } from "./actions";

type Group = { id: string; kind: string; name: string };

/**
 * An expense request (006 US7): what for, about how much, for which ministry or small
 * group, and a quote if there is one. It waits for a reviewer who is not the requester.
 */
export function RequestForm({ groups }: { groups: Group[] }) {
    const t = useTranslations("Finance.requests.form");
    const router = useRouter();
    const [file, setFile] = useState<File | null>(null);
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        getValues,
        formState: { errors },
    } = useForm<
        ExpenseRequestInput,
        unknown,
        z.output<typeof expenseRequestSchema>
    >({
        resolver: zodResolver(expenseRequestSchema),
        defaultValues: { purpose: "", amountEstimate: "", groupId: "" },
    });

    const onSubmit = handleSubmit(() => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await submitRequest(getValues());
                if (!res.ok) return setError(res.error);
                const { id } = res.value;
                // The request is sent; a refused quote is reported on its page.
                const sent = file
                    ? await sendFinanceFile(
                          file,
                          (size, mime) => prepareQuoteUpload(id, size, mime),
                          (path) => attachQuote(id, path),
                      )
                    : { ok: true };
                router.push(
                    `/admin/invoices/${id}?done=${sent.ok ? "sent" : "sentNoFile"}`,
                );
            } catch {
                setError("network");
            }
        });
    });

    const byKind = (kind: string) => groups.filter((g) => g.kind === kind);

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-2xl flex-col gap-5"
        >
            <FormAlert error={error} />
            <div className="flex flex-col gap-2">
                <Label htmlFor="purpose">{t("purpose")}</Label>
                <textarea
                    id="purpose"
                    rows={3}
                    maxLength={NOTE_MAX}
                    className={cn(NATIVE_FIELD, "py-2")}
                    aria-invalid={errors.purpose ? true : undefined}
                    aria-describedby={
                        errors.purpose ? "purpose-error" : "purpose-hint"
                    }
                    {...register("purpose")}
                />
                {errors.purpose?.message ? (
                    <PurposeError message={errors.purpose.message} />
                ) : (
                    <p
                        id="purpose-hint"
                        className="text-muted-foreground text-sm"
                    >
                        {t("purposeHint")}
                    </p>
                )}
            </div>
            <TextField
                id="amountEstimate"
                inputMode="numeric"
                autoComplete="off"
                label={t("amount")}
                hint={t("amountHint")}
                className="tabular h-10 w-full sm:w-64"
                error={errors.amountEstimate?.message}
                registration={register("amountEstimate")}
            />
            <SelectField
                id="groupId"
                label={t("group")}
                registration={register("groupId")}
            >
                <option value="">{t("noGroup")}</option>
                {(["ministry", "small_group"] as const).map(
                    (kind) =>
                        byKind(kind).length > 0 && (
                            <optgroup
                                key={kind}
                                label={t(`groupKinds.${kind}`)}
                            >
                                {byKind(kind).map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.name}
                                    </option>
                                ))}
                            </optgroup>
                        ),
                )}
            </SelectField>
            <div className="flex flex-col gap-2">
                <Label htmlFor="quote">{t("quote")}</Label>
                <input
                    id="quote"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    type="file"
                    accept={FINANCE_FILE_ACCEPT}
                    aria-describedby="quote-hint"
                    className="file:border-line file:bg-surface text-sm file:mr-3 file:rounded-full file:border file:px-3 file:py-1.5"
                />
                <p id="quote-hint" className="text-muted-foreground text-sm">
                    {t("quoteHint")}
                </p>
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

function PurposeError({ message }: { message: string }) {
    const t = useTranslations("Finance.errors");
    return (
        <p id="purpose-error" className="text-destructive text-sm">
            {t(message)}
        </p>
    );
}
