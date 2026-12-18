"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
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
import { FINANCE_FILE_ACCEPT } from "@/lib/finance/files";
import { NOTE_MAX, reasonSchema } from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import { FormAlert } from "../../settings/fields";
import { sendFinanceFile } from "@/lib/finance/upload-client";
import {
    attachReceipt,
    prepareReceiptUpload,
    voidTransaction,
} from "../actions";

/**
 * Void an entry with a reason, after a confirmation (006 US4). It stays in the ledger,
 * struck through; a transfer is voided as a pair. There is no delete.
 */
export function VoidEntry({
    id,
    version,
    transfer,
}: {
    id: string;
    version: number;
    transfer: boolean;
}) {
    const t = useTranslations("Finance.ledger.void");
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
                const res = await voidTransaction(
                    id,
                    parsed.data.reason,
                    version,
                );
                if (!res.ok) return setError(res.error);
                setOpen(false);
                router.replace(`/admin/finance/ledger/${id}?done=voided`);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button variant="outline" className="h-10 px-4">
                    {t("button")}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t("title")}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {transfer ? t("bodyTransfer") : t("body")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <FormAlert error={error} />
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="void-reason">{t("reason")}</Label>
                        <textarea
                            id="void-reason"
                            rows={3}
                            maxLength={NOTE_MAX}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className={cn(NATIVE_FIELD, "py-2")}
                            aria-invalid={reasonError ? true : undefined}
                            aria-describedby={
                                reasonError ? "void-reason-error" : undefined
                            }
                        />
                        {reasonError && (
                            <p
                                id="void-reason-error"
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
                        <Button
                            type="submit"
                            variant="destructive"
                            pending={pending}
                        >
                            {t("confirm")}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

/** Add or replace the receipt of an entry (PDF, JPG or PNG, up to 10 MB). */
export function ReceiptUpload({
    id,
    replace,
}: {
    id: string;
    replace: boolean;
}) {
    const t = useTranslations("Finance.ledger.receipt");
    const router = useRouter();
    const fileRef = useRef<HTMLInputElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const file = fileRef.current?.files?.[0];
        if (!file) return setError("fileEmpty");
        setError(null);
        startTransition(async () => {
            try {
                const res = await sendFinanceFile(
                    file,
                    (size, mime) => prepareReceiptUpload(id, size, mime),
                    (path) => attachReceipt(id, path),
                );
                if (!res.ok) return setError(res.error);
                if (fileRef.current) fileRef.current.value = "";
                router.replace(`/admin/finance/ledger/${id}?done=receipt`);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-3">
            <FormAlert error={error} />
            <div className="flex flex-col gap-2">
                <Label htmlFor="receipt-file">
                    {replace ? t("replace") : t("add")}
                </Label>
                <input
                    id="receipt-file"
                    ref={fileRef}
                    type="file"
                    accept={FINANCE_FILE_ACCEPT}
                    aria-describedby="receipt-file-hint"
                    className="file:border-line file:bg-surface text-sm file:mr-3 file:rounded-full file:border file:px-3 file:py-1.5"
                />
                <p
                    id="receipt-file-hint"
                    className="text-muted-foreground text-sm"
                >
                    {t("hint")}
                </p>
            </div>
            <Button
                type="submit"
                variant="outline"
                className="h-10 self-start px-4"
                pending={pending}
            >
                {t("upload")}
            </Button>
        </form>
    );
}
