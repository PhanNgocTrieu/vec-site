"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import type { MinistryError } from "@/lib/ministries/errors";
import { cn } from "@/lib/utils";
import { NOTE_MAX } from "@/lib/validation/ministries";
import { addTaskNote, taskNotes, type TaskNote } from "./actions";

/** The problem notes of a task, a short thread (009 US2): opened on demand. */
export function TaskNotes({
    taskId,
    title,
    count,
}: {
    taskId: string;
    title: string;
    count: number;
}) {
    const t = useTranslations("Plans");
    const format = useFormatter();
    const router = useRouter();
    const id = useId();
    const [open, setOpen] = useState(false);
    const [notes, setNotes] = useState<TaskNote[] | null>(null);
    const [body, setBody] = useState("");
    const [error, setError] = useState<MinistryError | null>(null);
    const [pending, startTransition] = useTransition();

    const load = () =>
        startTransition(async () => {
            const res = await taskNotes(taskId);
            if (res.ok) setNotes(res.notes);
            else setError(res.error);
        });

    const toggle = () => {
        const next = !open;
        setOpen(next);
        if (next && notes === null) load();
    };

    const add = () => {
        setError(null);
        if (body.trim() === "") {
            setError("invalid");
            return;
        }
        startTransition(async () => {
            const res = await addTaskNote(taskId, body);
            if (!res.ok) {
                setError(res.error);
                return;
            }
            setBody("");
            const thread = await taskNotes(taskId);
            if (thread.ok) setNotes(thread.notes);
            router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-2">
            <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={toggle}
                aria-expanded={open}
                aria-controls={`${id}-thread`}
                aria-label={t("task.notesFor", { count, title })}
                className="h-10 self-start px-2"
            >
                {t("task.notes", { count })}
            </Button>
            <div
                id={`${id}-thread`}
                hidden={!open}
                className="flex flex-col gap-3"
            >
                {notes === null ? (
                    <p className="text-muted-foreground text-sm">
                        {t("loading")}
                    </p>
                ) : notes.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                        {t("task.noNotes")}
                    </p>
                ) : (
                    <ol className="flex flex-col gap-2">
                        {notes.map((n) => (
                            <li
                                key={n.id}
                                className="bg-surface-muted rounded-md px-3 py-2 text-sm"
                            >
                                <p className="text-muted-foreground text-xs">
                                    {n.authorName ?? t("task.someone")} ·{" "}
                                    {format.dateTime(new Date(n.createdAt), {
                                        dateStyle: "medium",
                                        timeStyle: "short",
                                    })}
                                </p>
                                <p className="break-words whitespace-pre-line">
                                    {n.body}
                                </p>
                            </li>
                        ))}
                    </ol>
                )}
                <div className="flex flex-col gap-1">
                    <Label htmlFor={`${id}-body`} className="text-sm">
                        {t("task.addNote")}
                    </Label>
                    <textarea
                        id={`${id}-body`}
                        rows={2}
                        maxLength={NOTE_MAX}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        className={cn(NATIVE_FIELD, "py-2")}
                    />
                </div>
                {error && (
                    <p role="alert" className="text-destructive text-sm">
                        {error === "invalid"
                            ? t("errors.required")
                            : t(`saveErrors.${error}`)}
                    </p>
                )}
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={add}
                        disabled={pending}
                        className="h-10"
                    >
                        {t("task.sendNote")}
                    </Button>
                </div>
            </div>
        </div>
    );
}
