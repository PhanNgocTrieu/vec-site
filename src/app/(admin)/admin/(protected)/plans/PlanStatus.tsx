"use client";

import { useOptimistic, useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { StatusSelect } from "@/components/admin/StatusSelect";
import type { TaskStatus } from "@/lib/plans/progress";
import { setPlanStatus } from "./actions";
import { ErrorText } from "./useAction";

/** The status of a program, chosen where it is shown and saved at once (plans.manage). */
export function PlanStatus({
    id,
    title,
    status,
}: {
    id: string;
    title: string;
    status: TaskStatus;
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const [, startTransition] = useTransition();
    const [shown, show] = useOptimistic(status);
    const [error, setError] = useState<string | null>(null);
    return (
        <div className="flex max-w-40 flex-col gap-1">
            <StatusSelect
                value={shown}
                label={t("statusLabel", { title })}
                onChange={(next) => {
                    setError(null);
                    startTransition(async () => {
                        show(next);
                        const res = await setPlanStatus(id, next).catch(
                            () => ({ ok: false, error: "failed" }) as const,
                        );
                        if (!res.ok) setError(res.error);
                        router.refresh();
                    });
                }}
            />
            <ErrorText error={error} />
        </div>
    );
}
