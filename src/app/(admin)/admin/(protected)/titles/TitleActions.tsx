"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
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
    deleteTitle,
    moveTitle,
    setTitleHidden,
    type TitleActionResult,
} from "./actions";

/** The buttons of one title in the list. */
export function TitleActions({
    id,
    name,
    hidden,
    held,
    first,
    last,
}: {
    id: string;
    name: string;
    hidden: boolean;
    held: boolean;
    first: boolean;
    last: boolean;
}) {
    const t = useTranslations("Titles");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<TitleActionResult | null>(null);

    const run = (action: () => Promise<TitleActionResult>) => {
        setResult(null);
        startTransition(async () => {
            const res = await action();
            setResult(res);
            if (res.ok) router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-2 sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    variant="outline"
                    size="icon"
                    className="size-10"
                    aria-label={t("moveUp", { name })}
                    disabled={pending || first}
                    onClick={() => run(() => moveTitle(id, "up"))}
                >
                    <ArrowUp aria-hidden />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    className="size-10"
                    aria-label={t("moveDown", { name })}
                    disabled={pending || last}
                    onClick={() => run(() => moveTitle(id, "down"))}
                >
                    <ArrowDown aria-hidden />
                </Button>
                <Button asChild variant="outline" className="h-10 px-3">
                    <Link
                        href={`/admin/titles/${id}`}
                        aria-label={t("editLabel", { name })}
                    >
                        {t("edit")}
                    </Link>
                </Button>
                <Button
                    variant="outline"
                    className="h-10 px-3"
                    aria-label={
                        hidden
                            ? t("showLabel", { name })
                            : t("hideLabel", { name })
                    }
                    disabled={pending}
                    onClick={() => run(() => setTitleHidden(id, !hidden))}
                >
                    {hidden ? t("show") : t("hide")}
                </Button>
                {/* A title someone holds can only be hidden (spec US2). */}
                {!held && (
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button
                                variant="destructive"
                                className="h-10 px-3"
                                aria-label={t("deleteLabel", { name })}
                                disabled={pending}
                            >
                                {t("delete")}
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    {t("confirmDeleteTitle", { name })}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t("confirmDeleteText")}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>
                                    {t("cancel")}
                                </AlertDialogCancel>
                                <AlertDialogAction
                                    variant="destructive"
                                    onClick={() => run(() => deleteTitle(id))}
                                >
                                    {t("confirmDelete")}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                )}
            </div>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
