"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
import { NOTE_MAX, reasonSchema } from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import { FormAlert } from "../settings/fields";
import { closeMonth, reopenMonth } from "./actions";

/**
 * Close a month after a confirmation (006 US8). Confirmed offering counts of the month
 * that are not posted yet are named in the confirmation, so they are not forgotten.
 */
export function CloseMonth({
    month,
    label,
    unposted,
}: {
    month: string;
    label: string;
    unposted: number;
}) {
    const t = useTranslations("Finance.periods.close");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const run = () => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await closeMonth(month);
                if (!res.ok) return setError(res.error);
                setOpen(false);
                router.replace(`/admin/finance/periods?done=closed`);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button
                    className="h-10 px-4"
                    aria-label={t("label", { month: label })}
                >
                    {t("button")}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {t("title", { month: label })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>{t("body")}</AlertDialogDescription>
                </AlertDialogHeader>
                {unposted > 0 && (
                    <p
                        role="note"
                        className="bg-warning-bg text-warning-fg rounded-md p-3 text-sm"
                    >
                        {t("unposted", { count: unposted })}
                    </p>
                )}
                <FormAlert error={error} />
                <AlertDialogFooter>
                    <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                    <Button onClick={run} pending={pending}>
                        {t("confirm")}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

/** Reopen a closed month with a required reason (006 US8). */
export function ReopenMonth({
    month,
    label,
}: {
    month: string;
    label: string;
}) {
    const t = useTranslations("Finance.periods.reopen");
    const tErrors = useTranslations("Finance.errors");
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");
    const [reasonError, setReasonError] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const parsed = reasonSchema.safeParse({ reason });
        if (!parsed.success) {
            setReasonError(parsed.error.issues[0]?.message ?? "invalid");
            return;
        }
        setReasonError(null);
        setError(null);
        startTransition(async () => {
            try {
                const res = await reopenMonth(month, parsed.data.reason);
                if (!res.ok) return setError(res.error);
                setOpen(false);
                router.replace(`/admin/finance/periods?done=reopened`);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button
                    variant="outline"
                    className="h-10 px-4"
                    aria-label={t("label", { month: label })}
                >
                    {t("button")}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t("title", { month: label })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("body")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <FormAlert error={error} />
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="reopen-reason">{t("reason")}</Label>
                        <textarea
                            id="reopen-reason"
                            rows={3}
                            maxLength={NOTE_MAX}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className={cn(NATIVE_FIELD, "py-2")}
                            aria-invalid={reasonError ? true : undefined}
                            aria-describedby={
                                reasonError ? "reopen-reason-error" : undefined
                            }
                        />
                        {reasonError && (
                            <p
                                id="reopen-reason-error"
                                className="text-destructive text-sm"
                            >
                                {tErrors(reasonError)}
                            </p>
                        )}
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel type="button">
                            {t("cancel")}
                        </AlertDialogCancel>
                        <Button type="submit" pending={pending}>
                            {t("confirm")}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
}
