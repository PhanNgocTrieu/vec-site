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
import {
    setCategoryArchived,
    setFundArchived,
    setMoneyAccountArchived,
    type SettingsResult,
} from "./actions";

const ACTIONS = {
    fund: setFundArchived,
    account: setMoneyAccountArchived,
    category: setCategoryArchived,
} as const;

/**
 * Stop using a fund, money account or category (after a confirmation), or use it again.
 * Nothing is deleted: its entries stay in the ledger and the reports (plan D4).
 */
export function ArchiveButton({
    kind,
    id,
    name,
    archived,
}: {
    kind: keyof typeof ACTIONS;
    id: string;
    name: string;
    archived: boolean;
}) {
    const t = useTranslations("Finance.settings.archive");
    const tErrors = useTranslations("Finance.errors");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<SettingsResult | null>(null);

    const run = (value: boolean) => {
        setResult(null);
        startTransition(async () => {
            const res = await ACTIONS[kind](id, value);
            setResult(res);
            if (res.ok) router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-1 sm:items-end">
            {archived ? (
                <Button
                    variant="outline"
                    className="h-10 px-3"
                    aria-label={t("restoreLabel", { name })}
                    pending={pending}
                    onClick={() => run(false)}
                >
                    {t("restore")}
                </Button>
            ) : (
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button
                            variant="outline"
                            className="h-10 px-3"
                            aria-label={t("archiveLabel", { name })}
                            pending={pending}
                        >
                            {t("archive")}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t("confirmTitle", { name })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t("confirmBody")}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                            <AlertDialogAction onClick={() => run(true)}>
                                {t("archive")}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {tErrors(result.error)}
                </p>
            )}
        </div>
    );
}
