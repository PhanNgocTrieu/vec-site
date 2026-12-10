"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { PastoralNote } from "@/lib/members/pastoral-notes";
import {
    PASTORAL_NOTE_MAX,
    pastoralNoteSchema,
} from "@/lib/validation/pastoral-note";
import { todayIso } from "@/lib/validation/person";
import { addPastoralNote, editPastoralNote, type NoteError } from "./actions";
import { NATIVE_FIELD } from "@/components/ui/native-field";

const FIELD = `${NATIVE_FIELD} w-full py-2`;

type FormError = "dateInvalid" | "empty" | "tooLong" | NoteError;

/** The browser check before sending; the server checks again. */
function check(visitedOn: string, body: string): FormError | null {
    const parsed = pastoralNoteSchema.safeParse({ visitedOn, body });
    if (parsed.success) return null;
    const message = parsed.error.issues[0]?.message;
    return message === "dateInvalid" || message === "tooLong"
        ? message
        : "empty";
}

/**
 * The pastoral notes about one person (004 US7), rendered only for those allowed to see
 * them (the page passes nothing otherwise, so not even a count shows). Newest visit
 * first; authors edit their own notes; nothing is deleted. Shared by the profile page and
 * (T028) a group lead's page in My groups.
 */
export function PastoralNotes({
    personId,
    personName,
    notes,
}: {
    personId: string;
    personName: string;
    notes: PastoralNote[];
}) {
    const t = useTranslations("PastoralNotes");
    const router = useRouter();
    const [visitedOn, setVisitedOn] = useState(todayIso);
    const [body, setBody] = useState("");
    const [error, setError] = useState<FormError | null>(null);
    const [pending, startTransition] = useTransition();
    const id = useId();

    const add = (e: React.FormEvent) => {
        e.preventDefault();
        const problem = check(visitedOn, body);
        setError(problem);
        if (problem) return;
        startTransition(async () => {
            const res = await addPastoralNote(personId, { visitedOn, body });
            if (res.ok) {
                setBody("");
                setVisitedOn(todayIso());
                router.refresh();
            } else setError(res.error);
        });
    };

    return (
        <section
            aria-labelledby="pastoral-notes"
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
        >
            <h2
                id="pastoral-notes"
                className="text-heading text-xl font-semibold"
            >
                {t("title")}
            </h2>
            <p className="text-muted-foreground max-w-2xl text-sm">
                {t("intro")}
            </p>
            {notes.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t("empty", { name: personName })}
                </p>
            ) : (
                <ol className="divide-line border-line bg-surface flex flex-col divide-y rounded-md border">
                    {notes.map((n) => (
                        <NoteItem key={n.id} note={n} />
                    ))}
                </ol>
            )}
            <form
                onSubmit={add}
                noValidate
                aria-labelledby={`${id}-heading`}
                className="flex max-w-2xl flex-col gap-3"
            >
                <h3 id={`${id}-heading`} className="font-medium">
                    {t("add")}
                </h3>
                <NoteFields
                    id={id}
                    visitedOn={visitedOn}
                    body={body}
                    error={error}
                    onVisitedOn={setVisitedOn}
                    onBody={setBody}
                />
                <div>
                    <Button
                        type="submit"
                        className="h-10 px-4"
                        pending={pending}
                    >
                        {t("save")}
                    </Button>
                </div>
            </form>
        </section>
    );
}

function NoteFields({
    id,
    visitedOn,
    body,
    error,
    onVisitedOn,
    onBody,
}: {
    id: string;
    visitedOn: string;
    body: string;
    error: FormError | null;
    onVisitedOn: (v: string) => void;
    onBody: (v: string) => void;
}) {
    const t = useTranslations("PastoralNotes");
    const dateError = error === "dateInvalid";
    const bodyError = error !== null && !dateError;
    return (
        <>
            <div className="flex flex-col gap-1">
                <Label htmlFor={`${id}-date`}>{t("visitedOn")}</Label>
                <input
                    id={`${id}-date`}
                    type="date"
                    max={todayIso()}
                    value={visitedOn}
                    onChange={(e) => onVisitedOn(e.target.value)}
                    aria-invalid={dateError || undefined}
                    aria-describedby={dateError ? `${id}-error` : undefined}
                    className={`${FIELD} h-10 sm:max-w-48`}
                />
            </div>
            <div className="flex flex-col gap-1">
                <Label htmlFor={`${id}-body`}>{t("body")}</Label>
                <textarea
                    id={`${id}-body`}
                    rows={4}
                    maxLength={PASTORAL_NOTE_MAX}
                    value={body}
                    onChange={(e) => onBody(e.target.value)}
                    aria-invalid={bodyError || undefined}
                    aria-describedby={bodyError ? `${id}-error` : undefined}
                    className={FIELD}
                />
            </div>
            {error && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-destructive text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}
        </>
    );
}

function NoteItem({ note }: { note: PastoralNote }) {
    const t = useTranslations("PastoralNotes");
    const format = useFormatter();
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [visitedOn, setVisitedOn] = useState(note.visitedOn);
    const [body, setBody] = useState(note.body);
    const [error, setError] = useState<FormError | null>(null);
    const [pending, startTransition] = useTransition();
    const id = useId();
    // Noon UTC: the same calendar day in Vietnam whatever the server's zone.
    const day = format.dateTime(new Date(`${note.visitedOn}T12:00:00Z`), {
        dateStyle: "medium",
    });

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        const problem = check(visitedOn, body);
        setError(problem);
        if (problem) return;
        startTransition(async () => {
            const res = await editPastoralNote(note.id, { visitedOn, body });
            if (res.ok) {
                setEditing(false);
                router.refresh();
            } else setError(res.error);
        });
    };

    return (
        <li data-note className="flex flex-col gap-1 p-3 text-sm">
            <p className="text-muted-foreground">
                <time
                    dateTime={note.visitedOn}
                    className="text-foreground font-medium"
                >
                    {day}
                </time>
                {" · "}
                {note.authorName ?? t("formerUser")}
                {note.mine && ` ${t("you")}`}
                {note.edited && ` · ${t("edited")}`}
            </p>
            {editing ? (
                <form
                    onSubmit={save}
                    noValidate
                    aria-label={t("editLabel", { date: day })}
                    className="flex flex-col gap-3"
                >
                    <NoteFields
                        id={id}
                        visitedOn={visitedOn}
                        body={body}
                        error={error}
                        onVisitedOn={setVisitedOn}
                        onBody={setBody}
                    />
                    <div className="flex gap-2">
                        <Button type="submit" size="sm" pending={pending}>
                            {t("save")}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setEditing(false);
                                setVisitedOn(note.visitedOn);
                                setBody(note.body);
                                setError(null);
                            }}
                        >
                            {t("cancel")}
                        </Button>
                    </div>
                </form>
            ) : (
                <>
                    <p className="break-words whitespace-pre-line">
                        {note.body}
                    </p>
                    {note.mine && (
                        <div>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={t("editLabel", { date: day })}
                                onClick={() => setEditing(true)}
                            >
                                {t("edit")}
                            </Button>
                        </div>
                    )}
                </>
            )}
        </li>
    );
}
