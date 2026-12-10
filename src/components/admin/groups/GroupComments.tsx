"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { GroupComment } from "@/lib/members/group-comments";
import {
    COMMENT_MAX,
    groupCommentSchema,
} from "@/lib/validation/group-comment";
import {
    addGroupComment,
    editGroupComment,
    type CommentError,
} from "./comment-actions";
import { NATIVE_FIELD } from "@/components/ui/native-field";

const FIELD = `${NATIVE_FIELD} w-full py-2`;

type FormError = "empty" | "tooLong" | CommentError;

/** The browser check before sending; the server checks again. */
function check(body: string): FormError | null {
    const parsed = groupCommentSchema.safeParse({ body });
    if (parsed.success) return null;
    return parsed.error.issues[0]?.message === "tooLong" ? "tooLong" : "empty";
}

/**
 * A group's comment thread (004 US12, plan D21), shown only to its commenters. Anyone in
 * the thread writes; authors edit their own text; nothing is deleted. Closed (read-only)
 * on archived groups.
 */
export function GroupComments({
    groupId,
    comments,
    closed,
}: {
    groupId: string;
    comments: GroupComment[];
    closed: boolean;
}) {
    const t = useTranslations("GroupComments");
    const format = useFormatter();
    const router = useRouter();
    const [body, setBody] = useState("");
    const [error, setError] = useState<FormError | null>(null);
    const [pending, startTransition] = useTransition();
    const fieldId = useId();

    const post = (e: React.FormEvent) => {
        e.preventDefault();
        const problem = check(body);
        setError(problem);
        if (problem) return;
        startTransition(async () => {
            const res = await addGroupComment(groupId, { body });
            if (res.ok) {
                setBody("");
                router.refresh();
            } else setError(res.error);
        });
    };

    return (
        <section
            aria-labelledby="comments"
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
        >
            <h2 id="comments" className="text-heading text-xl font-semibold">
                {t("title")}
            </h2>
            <p className="text-muted-foreground max-w-2xl text-sm">
                {t("intro")}
            </p>
            {comments.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("empty")}</p>
            ) : (
                <ol className="divide-line border-line bg-surface flex flex-col divide-y rounded-md border">
                    {comments.map((c) => (
                        <CommentItem
                            key={c.id}
                            comment={c}
                            when={format.dateTime(new Date(c.createdAt), {
                                dateStyle: "medium",
                                timeStyle: "short",
                            })}
                            canEdit={c.mine && !closed}
                        />
                    ))}
                </ol>
            )}
            {closed ? (
                <p className="bg-info-bg text-info-fg rounded-md p-3 text-sm">
                    {t("closed")}
                </p>
            ) : (
                <form
                    onSubmit={post}
                    noValidate
                    className="flex max-w-2xl flex-col gap-2"
                >
                    <Label htmlFor={fieldId}>{t("write")}</Label>
                    <textarea
                        id={fieldId}
                        rows={3}
                        maxLength={COMMENT_MAX}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={
                            error ? `${fieldId}-error` : undefined
                        }
                        className={FIELD}
                    />
                    {error && (
                        <p
                            id={`${fieldId}-error`}
                            role="alert"
                            className="text-destructive text-sm"
                        >
                            {t(`errors.${error}`)}
                        </p>
                    )}
                    <div>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("post")}
                        </Button>
                    </div>
                </form>
            )}
        </section>
    );
}

function CommentItem({
    comment,
    when,
    canEdit,
}: {
    comment: GroupComment;
    when: string;
    canEdit: boolean;
}) {
    const t = useTranslations("GroupComments");
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [body, setBody] = useState(comment.body);
    const [error, setError] = useState<FormError | null>(null);
    const [pending, startTransition] = useTransition();
    const fieldId = useId();

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        const problem = check(body);
        setError(problem);
        if (problem) return;
        startTransition(async () => {
            const res = await editGroupComment(comment.id, { body });
            if (res.ok) {
                setEditing(false);
                router.refresh();
            } else setError(res.error);
        });
    };

    return (
        <li data-comment className="flex flex-col gap-1 p-3 text-sm">
            <p className="text-muted-foreground">
                <span className="text-foreground font-medium">
                    {comment.authorName ?? t("formerUser")}
                </span>
                {comment.mine && ` ${t("you")}`}
                {" · "}
                <time dateTime={comment.createdAt}>{when}</time>
                {comment.edited && ` · ${t("edited")}`}
            </p>
            {editing ? (
                <form
                    onSubmit={save}
                    noValidate
                    className="flex flex-col gap-2"
                >
                    <Label htmlFor={fieldId} className="sr-only">
                        {t("editField")}
                    </Label>
                    <textarea
                        id={fieldId}
                        rows={3}
                        maxLength={COMMENT_MAX}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={
                            error ? `${fieldId}-error` : undefined
                        }
                        className={FIELD}
                    />
                    {error && (
                        <p
                            id={`${fieldId}-error`}
                            role="alert"
                            className="text-destructive text-sm"
                        >
                            {t(`errors.${error}`)}
                        </p>
                    )}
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
                                setBody(comment.body);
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
                        {comment.body}
                    </p>
                    {canEdit && (
                        <div>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={t("editLabel", { when })}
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
