"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    NOTE_MAX,
    payRequestSchema,
    reasonSchema,
    type PayRequestInput,
} from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import {
    FormAlert,
    SelectField,
    DateRow,
    TextField,
} from "../../finance/settings/fields";
import { cancelRequest, payRequest, reviewRequest } from "../actions";

type AnyResult = { ok: true } | { ok: false; error: string };

/** Runs an action, then shows the request again with a done message. */
function useRun(id: string) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const run = (
        action: () => Promise<AnyResult>,
        done: string,
        after?: () => void,
    ) => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await action();
                if (!res.ok) return setError(res.error);
                after?.();
                router.replace(`/admin/invoices/${id}?done=${done}`);
            } catch {
                setError("network");
            }
        });
    };
    return { pending, error, run };
}

/** The requester cancels their pending request, after a confirmation. */
export function CancelRequest({
    id,
    version,
}: {
    id: string;
    version: number;
}) {
    const t = useTranslations("Finance.requests.cancel");
    const [open, setOpen] = useState(false);
    const { pending, error, run } = useRun(id);
    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button variant="outline" className="h-10 px-4">
                    {t("button")}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t("title")}</AlertDialogTitle>
                    <AlertDialogDescription>{t("body")}</AlertDialogDescription>
                </AlertDialogHeader>
                <FormAlert error={error} />
                <AlertDialogFooter>
                    <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
                    <Button
                        variant="destructive"
                        pending={pending}
                        onClick={() =>
                            run(
                                () => cancelRequest(id, version),
                                "cancelled",
                                () => setOpen(false),
                            )
                        }
                    >
                        {t("confirm")}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

/** A reviewer approves, or rejects with a reason the requester will see. */
export function ReviewRequest({
    id,
    version,
}: {
    id: string;
    version: number;
}) {
    const t = useTranslations("Finance.requests.review");
    const tErrors = useTranslations("Finance.errors");
    const { pending, error, run } = useRun(id);
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState("");
    const [reasonError, setReasonError] = useState<string | null>(null);

    const reject = () => {
        const parsed = reasonSchema.safeParse({ reason });
        if (!parsed.success) {
            setReasonError(parsed.error.issues[0]?.message ?? "invalid");
            return;
        }
        setReasonError(null);
        run(
            () => reviewRequest(id, false, parsed.data.reason, version),
            "rejected",
        );
    };

    return (
        <div className="flex flex-col gap-4">
            <FormAlert error={error} />
            {rejecting && (
                <div className="flex flex-col gap-2">
                    <Label htmlFor="reject-reason">{t("reason")}</Label>
                    <textarea
                        id="reject-reason"
                        rows={3}
                        maxLength={NOTE_MAX}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className={cn(NATIVE_FIELD, "py-2")}
                        aria-invalid={reasonError ? true : undefined}
                        aria-describedby={
                            reasonError
                                ? "reject-reason-error"
                                : "reject-reason-hint"
                        }
                    />
                    {reasonError ? (
                        <p
                            id="reject-reason-error"
                            className="text-destructive text-sm"
                        >
                            {tErrors(reasonError)}
                        </p>
                    ) : (
                        <p
                            id="reject-reason-hint"
                            className="text-muted-foreground text-sm"
                        >
                            {t("reasonHint")}
                        </p>
                    )}
                </div>
            )}
            <div className="flex flex-wrap gap-3">
                {rejecting ? (
                    <>
                        <Button
                            variant="outline"
                            className="h-10 px-4"
                            disabled={pending}
                            onClick={() => setRejecting(false)}
                        >
                            {t("back")}
                        </Button>
                        <Button
                            variant="destructive"
                            className="h-10 px-4"
                            pending={pending}
                            onClick={reject}
                        >
                            {t("sendReject")}
                        </Button>
                    </>
                ) : (
                    <>
                        <Button
                            className="h-10 px-5"
                            pending={pending}
                            onClick={() =>
                                run(
                                    () => reviewRequest(id, true, "", version),
                                    "approved",
                                )
                            }
                        >
                            {t("approve")}
                        </Button>
                        <Button
                            variant="outline"
                            className="h-10 px-4"
                            disabled={pending}
                            onClick={() => setRejecting(true)}
                        >
                            {t("reject")}
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}

type Choice = { id: string; name: string };

/** Someone with finance.record pays an approved request: the real amount, fund, money account. */
export function PayRequest({
    id,
    version,
    funds,
    accounts,
    categories,
    defaults,
}: {
    id: string;
    version: number;
    funds: Choice[];
    accounts: Choice[];
    categories: Choice[];
    defaults: PayRequestInput;
}) {
    const t = useTranslations("Finance.requests.pay");
    const { pending, error, run } = useRun(id);
    const {
        register,
        control,
        handleSubmit,
        getValues,
        formState: { errors },
    } = useForm<PayRequestInput, unknown, z.output<typeof payRequestSchema>>({
        resolver: zodResolver(payRequestSchema),
        defaultValues: defaults,
    });
    const options = (list: Choice[]) =>
        list.map((o) => (
            <option key={o.id} value={o.id}>
                {o.name}
            </option>
        ));

    return (
        <form
            noValidate
            onSubmit={handleSubmit(() =>
                run(() => payRequest(id, getValues(), version), "paid"),
            )}
            className="flex flex-col gap-4"
        >
            <p className="text-ink-muted text-sm">{t("hint")}</p>
            <FormAlert error={error} />
            <TextField
                id="payAmount"
                inputMode="numeric"
                autoComplete="off"
                label={t("amount")}
                className="tabular h-10 w-full sm:w-64"
                error={errors.amount?.message}
                registration={register("amount")}
            />
            <DateRow
                id="payDate"
                label={t("date")}
                className="w-full sm:w-56"
                error={errors.occurredOn?.message}
                control={control}
                name="occurredOn"
            />
            <SelectField
                id="payFund"
                label={t("fund")}
                error={errors.fundId?.message}
                registration={register("fundId")}
            >
                {options(funds)}
            </SelectField>
            <SelectField
                id="payAccount"
                label={t("account")}
                error={errors.accountId?.message}
                registration={register("accountId")}
            >
                {options(accounts)}
            </SelectField>
            <SelectField
                id="payCategory"
                label={t("category")}
                registration={register("categoryId")}
            >
                <option value="">{t("noCategory")}</option>
                {options(categories)}
            </SelectField>
            <div className="flex flex-col gap-2">
                <Label htmlFor="payNote">{t("note")}</Label>
                <textarea
                    id="payNote"
                    rows={2}
                    maxLength={NOTE_MAX}
                    className={cn(NATIVE_FIELD, "py-2")}
                    {...register("note")}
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
