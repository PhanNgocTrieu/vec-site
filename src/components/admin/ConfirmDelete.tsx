"use client";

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

/**
 * A delete button that asks first (volunteers use the admin: every delete is confirmed).
 * `action` is a server action already bound to the row; on success the page goes to
 * `doneHref` (with a ?done= message) or refreshes. Texts come translated from the page;
 * `errors` maps the action's error codes to messages. While it runs, the row it sits in
 * fades (`data-leaving`, globals.css).
 */
export function ConfirmDelete({
    action,
    doneHref,
    label,
    buttonLabel,
    title,
    text,
    confirm,
    cancel,
    errors,
    size = "sm",
}: {
    action: () => Promise<{ ok: true } | { ok: false; error: string }>;
    doneHref?: string;
    /** Accessible name of the button, when the visible text is not enough. */
    label?: string;
    /** Text, or an icon (then give `label`). */
    buttonLabel: React.ReactNode;
    title: string;
    text: string;
    confirm: string;
    cancel: string;
    errors: Record<string, string>;
    size?: "sm" | "lg";
}) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const run = () => {
        setError(null);
        startTransition(async () => {
            const res = await action();
            if (!res.ok) {
                setError(errors[res.error] ?? errors.failed ?? res.error);
                return;
            }
            if (doneHref) router.push(doneHref);
            else router.refresh();
        });
    };

    return (
        <div
            data-leaving={pending || undefined}
            className="flex flex-col items-start gap-2"
        >
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        variant={size === "lg" ? "destructive" : "ghost"}
                        size={size}
                        className={
                            size === "lg" ? "h-10 px-4" : "text-danger-fg"
                        }
                        pending={pending}
                        aria-label={label}
                    >
                        {buttonLabel}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{title}</AlertDialogTitle>
                        <AlertDialogDescription>{text}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{cancel}</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={run}>
                            {confirm}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg max-w-sm rounded-md p-2 text-sm"
                >
                    {error}
                </p>
            )}
        </div>
    );
}
