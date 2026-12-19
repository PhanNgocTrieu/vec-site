"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { PersonPicker } from "@/components/admin/people/PersonPicker";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { FINANCE_FILE_ACCEPT } from "@/lib/finance/files";
import { formatVnd } from "@/lib/finance/money";
import {
    NOTE_MAX,
    transactionSchema,
    type TransactionInput,
} from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import { FormAlert, SelectField, DateRow, TextField } from "../settings/fields";
import { sendFinanceFile } from "@/lib/finance/upload-client";
import {
    attachReceipt,
    findDonors,
    prepareReceiptUpload,
    saveTransaction,
} from "./actions";

type Choice = { id: string; name: string };
type CategoryChoice = Choice & { direction: "income" | "expense" };

const options = (list: { value: string; label: string }[]) =>
    list.map((o) => (
        <option key={o.value} value={o.value}>
            {o.label}
        </option>
    ));

/**
 * An income or expense (006 US4, US5): date, fund, money account, amount, category,
 * description, a donor on income (looked up by name), a receipt. An expense above what
 * the fund holds asks for a confirmation first (spec: warn, the recorder may still save).
 */
export function TransactionForm({
    funds,
    accounts,
    categories,
    defaults,
    txId,
    version,
    donor: initialDonor,
}: {
    funds: Choice[];
    accounts: Choice[];
    categories: CategoryChoice[];
    defaults: TransactionInput;
    txId?: string;
    version?: number;
    donor?: Choice | null;
}) {
    const t = useTranslations("Finance.ledger.form");
    const locale = useLocale();
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [overBalance, setOverBalance] = useState<number | null>(null);
    const [donor, setDonor] = useState<Choice | null>(initialDonor ?? null);
    const [file, setFile] = useState<File | null>(null);
    const {
        register,
        handleSubmit,
        control,
        getValues,
        formState: { errors },
    } = useForm<TransactionInput, unknown, z.output<typeof transactionSchema>>({
        resolver: zodResolver(transactionSchema),
        defaultValues: defaults,
    });
    const kind = useWatch({ control, name: "kind" });

    const send = (overBalanceOk: boolean) => {
        setError(null);
        startTransition(async () => {
            try {
                const input = {
                    ...getValues(),
                    donorPersonId: kind === "income" ? (donor?.id ?? "") : "",
                };
                const res = await saveTransaction(txId ?? null, input, {
                    version,
                    overBalanceOk,
                });
                if (!res.ok) {
                    if (res.error === "overBalance") {
                        return setOverBalance(res.balance);
                    }
                    return setError(res.error);
                }
                const { id } = res.value;
                // The entry is saved; a refused receipt is reported on its page.
                const sent = file
                    ? await sendFinanceFile(
                          file,
                          (size, mime) => prepareReceiptUpload(id, size, mime),
                          (path) => attachReceipt(id, path),
                      )
                    : { ok: true };
                const done = !sent.ok
                    ? "savedNoFile"
                    : txId
                      ? "saved"
                      : "added";
                router.push(`/admin/finance/entries/${id}?done=${done}`);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <div className="flex max-w-2xl flex-col gap-6">
            <form
                id="tx-form"
                noValidate
                onSubmit={handleSubmit(() => send(false))}
                className="flex flex-col gap-5"
            >
                <FormAlert error={error} />
                {!txId && (
                    <fieldset className="flex flex-col gap-2">
                        <legend className="mb-2 text-sm font-medium">
                            {t("kind")}
                        </legend>
                        <div className="flex flex-wrap gap-4">
                            {(["income", "expense"] as const).map((k) => (
                                <label
                                    key={k}
                                    className="flex min-h-10 items-center gap-2"
                                >
                                    <input
                                        type="radio"
                                        value={k}
                                        className="size-4"
                                        {...register("kind")}
                                    />
                                    {t(`kinds.${k}`)}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                )}
                <DateRow
                    id="occurredOn"
                    label={t("date")}
                    className="w-full sm:w-56"
                    error={errors.occurredOn?.message}
                    control={control}
                    name="occurredOn"
                />
                <SelectField
                    id="fundId"
                    label={t("fund")}
                    error={errors.fundId?.message}
                    registration={register("fundId")}
                >
                    {options(
                        funds.map((f) => ({ value: f.id, label: f.name })),
                    )}
                </SelectField>
                <SelectField
                    id="accountId"
                    label={t("account")}
                    error={errors.accountId?.message}
                    registration={register("accountId")}
                >
                    {options(
                        accounts.map((a) => ({ value: a.id, label: a.name })),
                    )}
                </SelectField>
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
                <SelectField
                    id="categoryId"
                    label={t("category")}
                    error={errors.categoryId?.message}
                    registration={register("categoryId")}
                >
                    {options([
                        { value: "", label: t("noCategory") },
                        ...categories
                            .filter((c) => c.direction === kind)
                            .map((c) => ({ value: c.id, label: c.name })),
                    ])}
                </SelectField>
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
                <div className="flex flex-col gap-2">
                    <Label htmlFor="receipt">{t("receipt")}</Label>
                    <input
                        id="receipt"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        type="file"
                        accept={FINANCE_FILE_ACCEPT}
                        aria-describedby="receipt-hint"
                        className="file:border-line file:bg-surface text-sm file:mr-3 file:rounded-full file:border file:px-3 file:py-1.5"
                    />
                    <p
                        id="receipt-hint"
                        className="text-muted-foreground text-sm"
                    >
                        {t("receiptHint")}
                    </p>
                </div>
            </form>

            {kind === "income" && (
                <section
                    aria-labelledby="donor-heading"
                    className="flex flex-col gap-3"
                >
                    <h2 id="donor-heading" className="text-sm font-medium">
                        {t("donor")}
                    </h2>
                    {donor ? (
                        <p className="flex flex-wrap items-center gap-2">
                            <span data-donor>{donor.name}</span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDonor(null)}
                                aria-label={t("removeDonor", {
                                    name: donor.name,
                                })}
                            >
                                <X aria-hidden />
                                {t("remove")}
                            </Button>
                        </p>
                    ) : (
                        <>
                            <p className="text-muted-foreground text-sm">
                                {t("donorHint")}
                            </p>
                            <PersonPicker
                                heading={t("findDonor")}
                                find={findDonors}
                            >
                                {(chosen, done) => (
                                    <Button
                                        type="button"
                                        className="self-start"
                                        onClick={() => {
                                            setDonor({
                                                id: chosen.id,
                                                name: chosen.fullName,
                                            });
                                            done();
                                        }}
                                    >
                                        {t("useDonor", {
                                            name: chosen.fullName,
                                        })}
                                    </Button>
                                )}
                            </PersonPicker>
                        </>
                    )}
                </section>
            )}

            <Button
                type="submit"
                form="tx-form"
                className="h-10 self-start px-5"
                pending={pending}
            >
                {txId ? t("save") : t("add")}
            </Button>

            <AlertDialog
                open={overBalance !== null}
                onOpenChange={(open) => !open && setOverBalance(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t("overBalance.title")}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("overBalance.body", {
                                balance: formatVnd(overBalance ?? 0, locale),
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t("overBalance.cancel")}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                setOverBalance(null);
                                send(true);
                            }}
                        >
                            {t("overBalance.confirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
