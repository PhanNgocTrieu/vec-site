"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { PlanResult } from "./actions";

/** Runs a server action, keeps its error, and reloads the page's data when it worked. */
export function useAction() {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const run = (action: () => Promise<PlanResult>, onFail?: () => void) => {
        setError(null);
        startTransition(async () => {
            const res = await action();
            if (!res.ok) {
                onFail?.();
                return setError(res.error);
            }
            router.refresh();
        });
    };
    return { run, pending, error, setError };
}

export function ErrorText({ error }: { error: string | null }) {
    const t = useTranslations("Plans");
    if (!error) return null;
    return (
        <p
            role="alert"
            className="bg-danger-bg text-danger-fg rounded-md p-2 text-sm"
        >
            {t(`errors.${error}`)}
        </p>
    );
}
