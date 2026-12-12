"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSundayCount, type SundayError } from "./actions";

/** Parses a count field: empty is "not counted yet", otherwise a whole number. */
const toCount = (v: string): number | null | undefined => {
    const s = v.trim();
    if (s === "") return null;
    return /^\d{1,4}$/.test(s) ? Number(s) : undefined;
};

/**
 * The head count (one number for everyone present, spec v0.3) and the newcomers who gave
 * no details. A head count below what the cell groups marked is a warning, not a block
 * (spec, edge cases).
 */
export function SundayCountForm({
    date,
    editable,
    version,
    headCount,
    anonymousNewcomers,
    markedTotal,
}: {
    date: string;
    editable: boolean;
    version: number | null;
    headCount: number | null;
    anonymousNewcomers: number;
    markedTotal: number;
}) {
    const t = useTranslations("Attendance.sunday");
    const router = useRouter();
    const id = useId();
    const [head, setHead] = useState(
        headCount === null ? "" : String(headCount),
    );
    const [anon, setAnon] = useState(anonymousNewcomers);
    // The version this form saves against; each save moves it on (40001 when stale).
    const [current, setCurrent] = useState(version);
    const [result, setResult] = useState<
        { ok: true } | { ok: false; error: SundayError } | null
    >(null);
    const [pending, startTransition] = useTransition();
    const parsed = toCount(head);
    const invalid = parsed === undefined;
    const below = typeof parsed === "number" && parsed < markedTotal;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (invalid) return;
        setResult(null);
        startTransition(async () => {
            const res = await saveSundayCount(
                date,
                { headCount: parsed, anonymousNewcomers: anon },
                current,
            );
            setResult(res.ok ? { ok: true } : res);
            if (res.ok) {
                setCurrent(res.version);
                router.refresh();
            }
        });
    };

    return (
        <form
            onSubmit={submit}
            noValidate
            aria-label={t("countsHeading")}
            className="flex flex-col gap-4"
        >
            <div className="flex flex-wrap gap-4">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-head`}>{t("headCount")}</Label>
                    <Input
                        id={`${id}-head`}
                        inputMode="numeric"
                        value={head}
                        disabled={!editable}
                        onChange={(e) => setHead(e.target.value)}
                        className="h-12 w-36 text-lg"
                        aria-invalid={invalid || undefined}
                        aria-describedby={`${id}-head-note`}
                    />
                    <p
                        id={`${id}-head-note`}
                        className="text-muted-foreground text-sm"
                    >
                        {invalid
                            ? t("errors.countInvalid")
                            : t("headCountHint")}
                    </p>
                </div>
                <div className="flex flex-col gap-1.5">
                    <span id={`${id}-anon`} className="text-sm font-medium">
                        {t("anonymousNewcomers")}
                    </span>
                    <div className="flex items-center gap-3">
                        <output
                            aria-labelledby={`${id}-anon`}
                            data-anonymous-newcomers
                            className="tabular min-w-10 text-2xl font-semibold"
                        >
                            {anon}
                        </output>
                        {editable && (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-12 px-4"
                                    onClick={() => setAnon((n) => n + 1)}
                                >
                                    <Plus aria-hidden />
                                    {t("addAnonymous")}
                                </Button>
                                {anon > 0 && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="h-12 px-4"
                                        onClick={() =>
                                            setAnon((n) => Math.max(0, n - 1))
                                        }
                                    >
                                        {t("removeAnonymous")}
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                    <p className="text-muted-foreground text-sm">
                        {t("anonymousHint")}
                    </p>
                </div>
            </div>

            {below && (
                <p
                    role="status"
                    className="bg-warning-bg text-warning-fg rounded-md p-3 text-sm"
                >
                    {t("belowMarked", { count: markedTotal })}
                </p>
            )}
            {result && (
                <p
                    role={result.ok ? "status" : "alert"}
                    className={
                        result.ok
                            ? "bg-success-bg text-success-fg rounded-md p-2 text-sm"
                            : "bg-danger-bg text-danger-fg rounded-md p-2 text-sm"
                    }
                >
                    {result.ok ? t("saved") : t(`errors.${result.error}`)}
                </p>
            )}
            {editable && (
                <div>
                    <Button
                        type="submit"
                        className="h-12 px-5"
                        pending={pending}
                        disabled={invalid}
                    >
                        {t("saveCounts")}
                    </Button>
                </div>
            )}
        </form>
    );
}
