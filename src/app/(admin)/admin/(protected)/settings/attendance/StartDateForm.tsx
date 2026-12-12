"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isDay } from "@/lib/attendance/dates";
import { saveAttendanceStartDate, type StartDateResult } from "./actions";

/** The attendance start date, with a save button (005 plan D10). */
export function StartDateForm({ startDate }: { startDate: string }) {
    const t = useTranslations("Attendance.settings");
    const router = useRouter();
    const id = useId();
    const [value, setValue] = useState(startDate);
    const [result, setResult] = useState<StartDateResult | null>(null);
    const [pending, startTransition] = useTransition();
    const invalid = !isDay(value);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (invalid) return;
        setResult(null);
        startTransition(async () => {
            const res = await saveAttendanceStartDate(value);
            setResult(res);
            if (res.ok) router.refresh();
        });
    };

    return (
        <form
            onSubmit={submit}
            noValidate
            aria-label={t("formLabel")}
            className="flex flex-col gap-3"
        >
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-date`}>{t("startDate")}</Label>
                <Input
                    id={`${id}-date`}
                    type="date"
                    required
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="h-10 w-full max-w-56"
                    aria-describedby={`${id}-hint`}
                />
                <p id={`${id}-hint`} className="text-muted-foreground text-sm">
                    {t("hint")}
                </p>
            </div>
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
            <div>
                <Button
                    type="submit"
                    className="h-10 px-4"
                    pending={pending}
                    disabled={invalid}
                >
                    {t("save")}
                </Button>
            </div>
        </form>
    );
}
