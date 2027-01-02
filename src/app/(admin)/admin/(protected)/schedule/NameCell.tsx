"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { NameCombobox } from "@/components/admin/NameCombobox";
import { cn } from "@/lib/utils";
import type { SermonResult } from "./actions";

/**
 * A cell of names typed straight into the schedule: leaving it saves it. Text only for who
 * may only read; "-" when empty.
 */
export function NameCell({
    label,
    maxLength,
    initial,
    names,
    canManage,
    save,
}: {
    label: string;
    maxLength: number;
    initial: string;
    /** Names offered in the drop list; any other can be typed. */
    names: string[];
    canManage: boolean;
    save: (value: string) => Promise<SermonResult>;
}) {
    const t = useTranslations("SermonSchedule");
    const [pending, startTransition] = useTransition();
    const [value, setValue] = useState(initial);
    /** What the database holds, so leaving an untouched cell saves nothing. */
    const [saved, setSaved] = useState(initial);
    const [error, setError] = useState<string | null>(null);

    if (!canManage)
        return (
            <p className="text-sm break-words lg:px-1.5 lg:py-1.5">
                {initial || "-"}
            </p>
        );

    /** The name being typed: a cell may hold several ("An, Bình"). */
    const last = value.match(/[^,;&/+]*$/)![0].trimStart();

    const leave = (text: string) => {
        const next = text.trim();
        if (next === saved) return;
        const before = saved;
        setSaved(next);
        setError(null);
        startTransition(async () => {
            const res = await save(next);
            if (res.ok) return;
            setSaved(before);
            setError(res.error);
        });
    };

    return (
        <div aria-busy={pending}>
            {/* The text wraps, so a long name shows in full; the field lies over it and
                appears while typing. */}
            <div className="group relative">
                <span
                    aria-hidden
                    className={cn(
                        "border-input group-hover:border-input block min-h-9 rounded-md border px-3 py-1.5 text-sm break-words group-focus-within:invisible lg:border-transparent lg:px-1.5",
                        !value && "text-ink-muted",
                    )}
                >
                    {value || "-"}
                </span>
                <NameCombobox
                    aria-label={label}
                    maxLength={maxLength}
                    listLabel={t("nameList")}
                    wrapperClassName="absolute inset-0"
                    chevronClassName="hidden group-focus-within:block"
                    className="h-full text-sm opacity-0 focus:opacity-100 md:text-sm lg:pl-1.5"
                    options={names.map((name) => ({ id: name, name }))}
                    value={value}
                    query={last}
                    onValueChange={setValue}
                    onPick={(o) => {
                        const next =
                            value.slice(0, value.length - last.length) + o.name;
                        setValue(next);
                        leave(next);
                    }}
                    onBlur={() => leave(value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                    }}
                />
            </div>
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg mt-1 rounded-md p-2 text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}
        </div>
    );
}
