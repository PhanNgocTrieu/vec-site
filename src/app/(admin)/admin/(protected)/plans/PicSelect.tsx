"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { PIC_OTHER_MAX } from "@/lib/validation/plans";
import { BARE } from "./cells";
import type { Choice, PicOptions } from "./pic";

const OTHER = "other";

/**
 * The PIC of a task or a program frame row: a department, a cell group, a church member, or
 * "Other" with a typed name (a guest). `onSave` gets the value of `picSchema`.
 */
export function PicSelect({
    value,
    name,
    options,
    label,
    onSave,
}: {
    value: string;
    /** The name of the saved PIC, kept when it is no longer in the lists. */
    name: string | null;
    options: PicOptions;
    label: string;
    onSave: (value: string) => void;
}) {
    const t = useTranslations("Plans.pic");
    const [picked, setPicked] = useState(
        value.startsWith("o:") ? OTHER : value,
    );
    const [other, setOther] = useState(
        value.startsWith("o:") ? value.slice(2) : "",
    );
    const known = [
        ...options.departments,
        ...options.cellGroups,
        ...options.members,
    ].some((c) => c.value === picked);
    const group = (title: string, list: Choice[]) =>
        list.length > 0 && (
            <optgroup label={title}>
                {list.map((c) => (
                    <option key={c.value} value={c.value}>
                        {c.label}
                    </option>
                ))}
            </optgroup>
        );
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <NativeSelect
                className={cn(BARE, "h-9 w-full min-w-0 pl-2")}
                aria-label={label}
                title={name ?? undefined}
                value={picked}
                onChange={(e) => {
                    const next = e.target.value;
                    setPicked(next);
                    // "Other" is saved once a name is typed.
                    if (next !== OTHER) onSave(next);
                }}
            >
                <option value="">-</option>
                {picked && picked !== OTHER && !known && (
                    <option value={picked}>{name}</option>
                )}
                {group(t("departments"), options.departments)}
                {group(t("cellGroups"), options.cellGroups)}
                {group(t("members"), options.members)}
                <option value={OTHER}>{t("other")}</option>
            </NativeSelect>
            {picked === OTHER && (
                <Input
                    aria-label={`${label}: ${t("otherName")}`}
                    placeholder={t("otherName")}
                    maxLength={PIC_OTHER_MAX}
                    className={cn(BARE, "h-9")}
                    value={other}
                    onChange={(e) => setOther(e.target.value)}
                    onBlur={() =>
                        onSave(other.trim() ? `o:${other.trim()}` : "")
                    }
                />
            )}
        </div>
    );
}
