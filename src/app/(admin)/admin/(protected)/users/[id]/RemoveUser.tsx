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
import { removeUser, type UserActionResult } from "./actions";

/** Remove a user from the admin, after a confirmation (not shown on one's own page). */
export function RemoveUser({
    userId,
    fullName,
}: {
    userId: string;
    fullName: string;
}) {
    const t = useTranslations("UserEdit");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<UserActionResult | null>(null);

    const remove = () => {
        setResult(null);
        startTransition(async () => {
            const res = await removeUser(userId);
            setResult(res);
            if (res.ok) router.push("/admin/users?done=removed");
        });
    };

    return (
        <section
            aria-labelledby="remove-heading"
            className="border-line bg-surface shadow-card rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
        >
            <h2
                id="remove-heading"
                className="text-heading text-xl font-semibold"
            >
                {t("removeHeading")}
            </h2>
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <p className="text-muted-foreground text-sm">{t("removeHint")}</p>
            <AlertDialog>
                <div>
                    <AlertDialogTrigger asChild>
                        <Button
                            variant="destructive"
                            size="lg"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("remove")}
                        </Button>
                    </AlertDialogTrigger>
                </div>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t("confirmTitle", { name: fullName })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("confirmText")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={remove}
                        >
                            {t("confirmRemove")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
}
