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
import { setUserDisabled, type UserActionResult } from "./actions";

/** Disable (after a confirmation) or enable an account. */
export function UserStatus({
    userId,
    fullName,
    disabled,
    isSelf,
}: {
    userId: string;
    fullName: string;
    disabled: boolean;
    isSelf: boolean;
}) {
    const t = useTranslations("UserEdit");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<UserActionResult | null>(null);

    const change = (disable: boolean) => {
        setResult(null);
        startTransition(async () => {
            const res = await setUserDisabled(userId, disable);
            setResult(res);
            // Reload the page: the new status shows, and someone who disabled their own
            // account is signed out.
            if (res.ok) router.refresh();
        });
    };

    return (
        <section
            aria-labelledby="status-heading"
            className="border-line bg-surface shadow-card rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
        >
            <h2
                id="status-heading"
                className="text-heading text-xl font-semibold"
            >
                {t("statusHeading")}
            </h2>
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            {disabled ? (
                <>
                    <p className="text-muted-foreground text-sm">
                        {t("enableHint")}
                    </p>
                    <div>
                        <Button
                            variant="outline"
                            size="lg"
                            className="h-10 px-4"
                            pending={pending}
                            onClick={() => change(false)}
                        >
                            {t("enable")}
                        </Button>
                    </div>
                </>
            ) : (
                <>
                    <p className="text-muted-foreground text-sm">
                        {t("disableHint")}
                    </p>
                    <AlertDialog>
                        <div>
                            <AlertDialogTrigger asChild>
                                <Button
                                    variant="destructive"
                                    size="lg"
                                    className="h-10 px-4"
                                    pending={pending}
                                >
                                    {t("disable")}
                                </Button>
                            </AlertDialogTrigger>
                        </div>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    {t("confirmTitle", { name: fullName })}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {isSelf
                                        ? t("confirmSelf")
                                        : t("confirmText")}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>
                                    {t("cancel")}
                                </AlertDialogCancel>
                                <AlertDialogAction
                                    variant="destructive"
                                    onClick={() => change(true)}
                                >
                                    {t("confirmDisable")}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </>
            )}
        </section>
    );
}
