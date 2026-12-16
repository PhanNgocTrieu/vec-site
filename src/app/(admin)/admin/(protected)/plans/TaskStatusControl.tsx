"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import type { MinistryError } from "@/lib/ministries/errors";
import { cn } from "@/lib/utils";
import {
    NOTE_MAX,
    TASK_STATUSES,
    type TaskStatus,
} from "@/lib/validation/ministries";
import { setTaskStatus } from "./actions";

/**
 * Change a task's status (009 US2, US6; plan D5): for the people given the task and the
 * editors. Moving to "Waiting" asks what blocks it; the note goes to the task's thread.
 */
export function TaskStatusControl({
    taskId,
    title,
    version,
    status,
}: {
    taskId: string;
    title: string;
    version: number;
    status: TaskStatus;
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [next, setNext] = useState<TaskStatus>(status);
    const [note, setNote] = useState("");
    const [error, setError] = useState<
        MinistryError | "blockedNeedsNote" | null
    >(null);
    const changing = next !== status;
    const needsNote = next === "blocked";

    const save = () => {
        setError(null);
        if (needsNote && note.trim() === "") {
            setError("blockedNeedsNote");
            return;
        }
        startTransition(async () => {
            const res = await setTaskStatus(taskId, version, {
                status: next,
                note,
            });
            if (!res.ok) {
                setError(res.error);
                return;
            }
            setNote("");
            router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`${id}-status`} className="text-sm">
                        {t("task.statusLabel")}
                    </Label>
                    <select
                        id={`${id}-status`}
                        aria-label={t("task.statusFor", { title })}
                        value={next}
                        onChange={(e) => {
                            setNext(e.target.value as TaskStatus);
                            setError(null);
                        }}
                        className={cn(NATIVE_FIELD, "h-11 min-w-40")}
                    >
                        {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {t(`taskStatus.${s}`)}
                            </option>
                        ))}
                    </select>
                </div>
                {changing && (
                    <Button
                        type="button"
                        onClick={save}
                        disabled={pending}
                        className="h-11"
                    >
                        {pending ? t("saving") : t("task.saveStatus")}
                    </Button>
                )}
            </div>
            {changing && (
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`${id}-note`} className="text-sm">
                        {needsNote
                            ? t("task.blockedNote")
                            : t("task.optionalNote")}
                    </Label>
                    <textarea
                        id={`${id}-note`}
                        rows={2}
                        maxLength={NOTE_MAX}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        aria-invalid={error === "blockedNeedsNote" || undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                        className={cn(NATIVE_FIELD, "py-2")}
                    />
                </div>
            )}
            {error && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-destructive text-sm"
                >
                    {error === "blockedNeedsNote"
                        ? t("errors.blockedNeedsNote")
                        : t(`saveErrors.${error}`)}
                </p>
            )}
        </div>
    );
}
