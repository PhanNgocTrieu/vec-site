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
import { eraseNewcomer, type EraseNewcomerResult } from "./actions";

/** "Erase on request", with a confirmation (destructive). */
export function EraseNewcomer({ id, name }: { id: string; name: string }) {
    const t = useTranslations("Newcomers");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<EraseNewcomerResult | null>(null);

    const erase = () =>
        startTransition(async () => {
            const res = await eraseNewcomer(id);
            setResult(res);
            router.refresh();
        });

    return (
        <div className="flex flex-col items-end gap-1">
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        pending={pending}
                        aria-label={t("eraseLabel", { name })}
                    >
                        {t("erase")}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t("eraseTitle")}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("eraseBody", { name })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={erase}
                        >
                            {t("eraseConfirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
