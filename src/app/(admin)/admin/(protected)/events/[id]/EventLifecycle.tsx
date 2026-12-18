"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RowActions } from "@/components/admin/RowActions";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { deleteEvent, setEventCancelled, type EventResult } from "../actions";

type Ask = "cancel" | "restore" | "delete";

/**
 * The actions of an event page (owner, 2026-12-18): "Edit" opens the edit page; cancel,
 * bring back and delete sit in the ⋮ menu and each asks first. Nothing is editable on
 * the page itself.
 */
export function EventLifecycle({
    id,
    title,
    cancelled,
}: {
    id: string;
    title: string;
    cancelled: boolean;
}) {
    const t = useTranslations("Events");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [ask, setAsk] = useState<Ask | null>(null);
    const [result, setResult] = useState<EventResult | null>(null);

    const run = (action: () => Promise<EventResult>, after?: string) =>
        startTransition(async () => {
            const res = await action();
            setResult(res);
            if (res.ok && after) router.push(after);
            else router.refresh();
        });

    const dialogs: Record<
        Ask,
        { title: string; body: string; confirm: string; go: () => void }
    > = {
        cancel: {
            title: t("cancelTitle"),
            body: t("cancelBody"),
            confirm: t("cancelEvent"),
            go: () => run(() => setEventCancelled(id, true)),
        },
        restore: {
            title: t("restoreTitle"),
            body: t("restoreBody"),
            confirm: t("restore"),
            go: () => run(() => setEventCancelled(id, false)),
        },
        delete: {
            title: t("deleteTitle"),
            body: t("deleteBody"),
            confirm: t("delete"),
            go: () => run(() => deleteEvent(id), "/admin/events?done=deleted"),
        },
    };
    const open = ask ? dialogs[ask] : null;

    return (
        <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
                <Button asChild>
                    <Link href={`/admin/events/${id}/edit`}>
                        <Pencil aria-hidden />
                        {t("edit")}
                    </Link>
                </Button>
                <RowActions label={t("moreActions", { title })}>
                    {cancelled ? (
                        <DropdownMenuItem
                            disabled={pending}
                            onSelect={() => setAsk("restore")}
                        >
                            {t("menu.restore")}
                        </DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem
                            disabled={pending}
                            onSelect={() => setAsk("cancel")}
                        >
                            {t("menu.cancel")}
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                        variant="destructive"
                        disabled={pending}
                        onSelect={() => setAsk("delete")}
                    >
                        {t("menu.delete")}
                    </DropdownMenuItem>
                </RowActions>
            </div>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <AlertDialog
                open={open !== null}
                onOpenChange={(o) => !o && setAsk(null)}
            >
                {open && (
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>{open.title}</AlertDialogTitle>
                            <AlertDialogDescription>
                                {open.body}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                            <AlertDialogAction
                                variant={
                                    ask === "restore"
                                        ? "default"
                                        : "destructive"
                                }
                                onClick={open.go}
                            >
                                {open.confirm}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                )}
            </AlertDialog>
        </div>
    );
}
