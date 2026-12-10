"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NOTE_MAX, mismatchSchema } from "@/lib/validation/finance";
import { cn } from "@/lib/utils";
import { FormAlert } from "../../settings/fields";
import {
    confirmCount,
    postCount,
    reportMismatch,
    type CountResult,
} from "../actions";

/** Runs an action; on a network error the page stays as it is and says so. */
function useAction(id: string) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    // After a mismatch the checker no longer sees the count (RLS): back to the list.
    const run = (
        action: () => Promise<CountResult>,
        done: string,
        toList = false,
    ) => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await action();
                if (!res.ok) return setError(res.error);
                router.replace(
                    `/admin/finance/counts${toList ? "" : `/${id}`}?done=${done}`,
                );
            } catch {
                setError("network");
            }
        });
    };
    return { pending, error, setError, run };
}

/**
 * The second person checks a count (006 US2, plan D8): confirm the amounts, or say what
 * does not match and send it back. Never shown to the person who made it; the database
 * refuses them anyway.
 */
export function CheckCount({
    id,
    version,
    makerName,
}: {
    id: string;
    version: number;
    makerName: string;
}) {
    const t = useTranslations("Finance.counts.detail");
    const tErrors = useTranslations("Finance.errors");
    const { pending, error, setError, run } = useAction(id);
    const [mismatch, setMismatch] = useState(false);
    const [note, setNote] = useState("");
    const [noteError, setNoteError] = useState<string | null>(null);

    const sendMismatch = () => {
        const parsed = mismatchSchema.safeParse({ note });
        if (!parsed.success) {
            setNoteError(parsed.error.issues[0]?.message ?? "invalid");
            return;
        }
        setNoteError(null);
        run(
            () => reportMismatch(id, parsed.data.note, version),
            "mismatch",
            true,
        );
    };

    return (
        <div className="flex flex-col gap-4 pb-28">
            <p className="text-ink-muted text-sm">{t("checkHint")}</p>
            <FormAlert error={error} />
            {mismatch && (
                <div className="flex flex-col gap-2">
                    <Label htmlFor="mismatchNote">{t("mismatchLabel")}</Label>
                    <textarea
                        id="mismatchNote"
                        rows={3}
                        maxLength={NOTE_MAX}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className={cn(NATIVE_FIELD, "py-2")}
                        aria-invalid={noteError ? true : undefined}
                        aria-describedby={
                            noteError
                                ? "mismatchNote-error"
                                : "mismatchNote-hint"
                        }
                    />
                    {noteError ? (
                        <p
                            id="mismatchNote-error"
                            className="text-destructive text-sm"
                        >
                            {tErrors(noteError)}
                        </p>
                    ) : (
                        <p
                            id="mismatchNote-hint"
                            className="text-muted-foreground text-sm"
                        >
                            {t("mismatchHint")}
                        </p>
                    )}
                </div>
            )}
            {/* Layout I: the main buttons stay at the bottom of the screen. */}
            <div className="border-line bg-surface fixed inset-x-0 bottom-0 z-20 border-t px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] lg:left-[16.25rem]">
                <div className="mx-auto flex max-w-3xl flex-wrap justify-end gap-3">
                    {mismatch ? (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                className="h-12 px-5"
                                disabled={pending}
                                onClick={() => {
                                    setMismatch(false);
                                    setNoteError(null);
                                    setError(null);
                                }}
                            >
                                {t("cancel")}
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                className="h-12 px-5"
                                pending={pending}
                                onClick={sendMismatch}
                            >
                                {t("sendMismatch", { name: makerName })}
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                className="h-12 px-5"
                                disabled={pending}
                                onClick={() => setMismatch(true)}
                            >
                                {t("mismatch")}
                            </Button>
                            <Button
                                type="button"
                                className="h-12 px-6 text-base"
                                pending={pending}
                                onClick={() =>
                                    run(
                                        () => confirmCount(id, version),
                                        "confirmed",
                                    )
                                }
                            >
                                {t("confirm")}
                            </Button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

/** The Treasurer posts a confirmed count into the money account it went to (006 US3). */
export function PostCount({
    id,
    version,
    accounts,
}: {
    id: string;
    version: number;
    accounts: { id: string; name: string }[];
}) {
    const t = useTranslations("Finance.counts.detail");
    const { pending, error, run } = useAction(id);
    const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");

    if (accounts.length === 0) {
        return <p className="text-ink-muted text-sm">{t("noAccount")}</p>;
    }
    return (
        <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                run(() => postCount(id, accountId, version), "posted");
            }}
        >
            <p className="text-ink-muted text-sm">{t("postHint")}</p>
            <FormAlert error={error} />
            <div className="flex flex-col gap-2">
                <Label htmlFor="postAccount">{t("account")}</Label>
                <select
                    id="postAccount"
                    className={cn(NATIVE_FIELD, "h-12 w-full sm:w-80")}
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                >
                    {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                            {a.name}
                        </option>
                    ))}
                </select>
            </div>
            <Button
                type="submit"
                className="h-12 self-start px-6 text-base"
                pending={pending}
            >
                {t("post")}
            </Button>
        </form>
    );
}
