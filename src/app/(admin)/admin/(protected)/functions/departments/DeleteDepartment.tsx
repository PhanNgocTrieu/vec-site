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
import { deleteGroup, type GroupActionResult } from "../../groups/actions";

/** Delete one department after a confirmation; says why when it cannot be deleted. */
export function DeleteDepartment({ id, name }: { id: string; name: string }) {
    const t = useTranslations("Functions.departments");
    const tg = useTranslations("Groups");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<GroupActionResult | null>(null);

    const remove = () => {
        setResult(null);
        startTransition(async () => {
            const res = await deleteGroup(id);
            setResult(res);
            if (res.ok)
                router.push("/admin/functions/departments?done=deleted");
        });
    };

    return (
        <div
            data-leaving={pending || undefined}
            className="flex flex-col items-end gap-2"
        >
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger-fg"
                        pending={pending}
                        aria-label={t("deleteLabel", { name })}
                    >
                        {t("delete")}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t("confirmTitle", { name })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("confirmText")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{tg("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={remove}
                        >
                            {t("confirmDelete")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg max-w-xs rounded-md p-2 text-left text-sm"
                >
                    {result.error === "hasHistory"
                        ? t("hasHistory")
                        : tg(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
