"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
    AlertDialog,
    AlertDialogAction,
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
import { REASON_MAX } from "@/lib/validation/member-change";
import { reviewMemberChange, type ReviewResult } from "./actions";

/** Approve (with a confirmation) or reject (with a reason) one request. */
export function ReviewButtons({
    requestId,
    personName,
}: {
    requestId: string;
    personName: string;
}) {
    const t = useTranslations("MemberChanges");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<ReviewResult | null>(null);
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState("");
    const reasonId = `reason-${requestId}`;

    const review = (approve: boolean) =>
        startTransition(async () => {
            const res = await reviewMemberChange(requestId, approve, reason);
            setResult(res);
            if (res.ok) {
                setRejecting(false);
                router.push(
                    `/admin/member-changes?done=${approve ? "approved" : "rejected"}`,
                );
                router.refresh();
            }
        });

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button
                            type="button"
                            className="h-10 px-4"
                            disabled={pending}
                            aria-label={t("approveLabel", { name: personName })}
                        >
                            {t("approve")}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t("approveTitle")}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t("approveBody", { name: personName })}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                            <AlertDialogAction onClick={() => review(true)}>
                                {t("approve")}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
                <AlertDialog open={rejecting} onOpenChange={setRejecting}>
                    <AlertDialogTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 px-4"
                            disabled={pending}
                            aria-label={t("rejectLabel", { name: personName })}
                        >
                            {t("reject")}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <form
                            className="flex flex-col gap-4"
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (!reason.trim()) {
                                    setResult({
                                        ok: false,
                                        error: "reasonRequired",
                                    });
                                    return;
                                }
                                review(false);
                            }}
                        >
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    {t("rejectTitle")}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t("rejectBody", { name: personName })}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor={reasonId}>
                                    {t("reasonLabel")}
                                    <span aria-hidden> *</span>
                                </Label>
                                <textarea
                                    id={reasonId}
                                    rows={3}
                                    maxLength={REASON_MAX}
                                    aria-required
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    className="border-input focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3"
                                />
                                {result &&
                                    !result.ok &&
                                    result.error === "reasonRequired" && (
                                        <p
                                            role="alert"
                                            className="text-destructive text-sm"
                                        >
                                            {t("errors.reasonRequired")}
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
                                    disabled={pending}
                                >
                                    {t("reject")}
                                </Button>
                            </AlertDialogFooter>
                        </form>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
            {result && !result.ok && result.error !== "reasonRequired" && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
