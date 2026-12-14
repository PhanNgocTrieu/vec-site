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
import { deleteEvent, setEventCancelled, type EventResult } from "../actions";

/**
 * Cancel (or bring back) an event, or delete one nobody registered for (plan 3.4): an
 * event with registrations stays, cancelled. Both ask first.
 */
export function EventLifecycle({
    id,
    cancelled,
    hasRegistrations,
}: {
    id: string;
    cancelled: boolean;
    hasRegistrations: boolean;
}) {
    const t = useTranslations("Events");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<EventResult | null>(null);

    const run = (action: () => Promise<EventResult>, after?: string) =>
        startTransition(async () => {
            const res = await action();
            setResult(res);
            if (res.ok && after) router.push(after);
            else router.refresh();
        });

    const confirm = (
        trigger: string,
        title: string,
        body: string,
        confirmLabel: string,
        onConfirm: () => void,
        destructive = true,
    ) => (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button type="button" variant="outline" pending={pending}>
                    {trigger}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{body}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                    <AlertDialogAction
                        variant={destructive ? "destructive" : "default"}
                        onClick={onConfirm}
                    >
                        {confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );

    return (
        <section
            aria-labelledby="event-lifecycle"
            className="border-line bg-surface shadow-card rounded-card flex max-w-3xl flex-col gap-3 border p-4 md:p-6"
        >
            <h2
                id="event-lifecycle"
                className="text-heading text-lg font-semibold"
            >
                {t("lifecycleHeading")}
            </h2>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                {cancelled
                    ? confirm(
                          t("restore"),
                          t("restoreTitle"),
                          t("restoreBody"),
                          t("restore"),
                          () => run(() => setEventCancelled(id, false)),
                          false,
                      )
                    : confirm(
                          t("cancelEvent"),
                          t("cancelTitle"),
                          t("cancelBody"),
                          t("cancelEvent"),
                          () => run(() => setEventCancelled(id, true)),
                      )}
                {!hasRegistrations &&
                    confirm(
                        t("delete"),
                        t("deleteTitle"),
                        t("deleteBody"),
                        t("delete"),
                        () =>
                            run(
                                () => deleteEvent(id),
                                "/admin/events?done=deleted",
                            ),
                    )}
            </div>
            {hasRegistrations && (
                <p className="text-muted-foreground text-sm">
                    {t("deleteHint")}
                </p>
            )}
        </section>
    );
}
