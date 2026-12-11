"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    REPORT_COMMENT_MAX,
    reportCommentSchema,
} from "@/lib/validation/finance";
import type { MonthNotes } from "./data";
import {
    addReportComment,
    editReportComment,
    markMonthChecked,
} from "./actions";

const FIELD = `${NATIVE_FIELD} w-full py-2`;

/** The browser check before sending (a key of Finance.errors); the server checks again. */
function check(body: string): string | null {
    const parsed = reportCommentSchema.safeParse({ body });
    return parsed.success
        ? null
        : (parsed.error.issues[0]?.message ?? "invalid");
}

/**
 * Who checked a monthly report, and the button to add oneself (006 US10). Shown to every
 * finance viewer; the button only to those who may comment (RLS decides again).
 */
export function MonthReview({
    month,
    reviews,
    canReview,
}: {
    month: string;
    reviews: MonthNotes["reviews"];
    canReview: boolean;
}) {
    const t = useTranslations("Finance.reports.review");
    const tErrors = useTranslations("Finance.errors");
    const format = useFormatter();
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const done = reviews.some((r) => r.mine);

    const mark = () => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await markMonthChecked(month);
                if (res.ok) router.refresh();
                else setError(res.error);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <section
            aria-labelledby="report-review"
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-4 md:p-6"
        >
            <h2
                id="report-review"
                className="font-heading text-heading text-xl font-semibold"
            >
                {t("title")}
            </h2>
            {reviews.length === 0 ? (
                <p className="text-ink-muted text-sm">{t("none")}</p>
            ) : (
                <ul className="flex flex-col gap-1 text-sm">
                    {reviews.map((r) => (
                        <li key={r.id} data-review>
                            {t("by", {
                                name: r.name ?? t("formerUser"),
                                time: format.dateTime(new Date(r.at), {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                }),
                            })}
                        </li>
                    ))}
                </ul>
            )}
            {canReview && !done && (
                <div className="flex flex-col items-start gap-2">
                    <p className="text-ink-muted text-sm">{t("hint")}</p>
                    <Button
                        type="button"
                        className="h-10 px-4"
                        onClick={mark}
                        pending={pending}
                    >
                        {t("button")}
                    </Button>
                </div>
            )}
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {tErrors(error)}
                </p>
            )}
        </section>
    );
}

/**
 * The comments on a monthly report (006 US10, plan D18): questions and the Treasurer's
 * answers. Authors edit their own text; nothing is deleted; the numbers never change.
 */
export function ReportComments({
    month,
    comments,
    canComment,
}: {
    month: string;
    comments: MonthNotes["comments"];
    canComment: boolean;
}) {
    const t = useTranslations("Finance.reports.comments");
    const tErrors = useTranslations("Finance.errors");
    const format = useFormatter();
    const router = useRouter();
    const [body, setBody] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const fieldId = useId();

    const post = (e: React.FormEvent) => {
        e.preventDefault();
        const problem = check(body);
        setError(problem);
        if (problem) return;
        startTransition(async () => {
            try {
                const res = await addReportComment(month, { body });
                if (res.ok) {
                    setBody("");
                    router.refresh();
                } else setError(res.error);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <section
            aria-labelledby="report-comments"
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
        >
            <h2
                id="report-comments"
                className="font-heading text-heading text-xl font-semibold"
            >
                {t("title")}
            </h2>
            <p className="text-ink-muted max-w-2xl text-sm">{t("intro")}</p>
            {comments.length === 0 ? (
                <p className="text-ink-muted text-sm">{t("empty")}</p>
            ) : (
                <ol className="divide-line border-line flex flex-col divide-y rounded-md border">
                    {comments.map((c) => (
                        <CommentItem
                            key={c.id}
                            comment={c}
                            when={format.dateTime(new Date(c.createdAt), {
                                dateStyle: "medium",
                                timeStyle: "short",
                            })}
                            canEdit={c.mine && canComment}
                        />
                    ))}
                </ol>
            )}
            {canComment ? (
                <form
                    onSubmit={post}
                    noValidate
                    className="flex max-w-2xl flex-col gap-2"
                >
                    <Label htmlFor={fieldId}>{t("write")}</Label>
                    <textarea
                        id={fieldId}
                        rows={3}
                        maxLength={REPORT_COMMENT_MAX}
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
                            {tErrors(error)}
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
            ) : (
                <p className="bg-info-bg text-info-fg rounded-md p-3 text-sm">
                    {t("readOnly")}
                </p>
            )}
        </section>
    );
}

function CommentItem({
    comment,
    when,
    canEdit,
}: {
    comment: MonthNotes["comments"][number];
    when: string;
    canEdit: boolean;
}) {
    const t = useTranslations("Finance.reports.comments");
    const tErrors = useTranslations("Finance.errors");
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [body, setBody] = useState(comment.body);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const fieldId = useId();

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        const problem = check(body);
        setError(problem);
        if (problem) return;
        startTransition(async () => {
            try {
                const res = await editReportComment(comment.id, { body });
                if (res.ok) {
                    setEditing(false);
                    router.refresh();
                } else setError(res.error);
            } catch {
                setError("network");
            }
        });
    };

    return (
        <li data-comment className="flex flex-col gap-1 p-3 text-sm">
            <p className="text-ink-muted">
                <span className="text-ink font-medium">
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
                        maxLength={REPORT_COMMENT_MAX}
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
                            {tErrors(error)}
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
