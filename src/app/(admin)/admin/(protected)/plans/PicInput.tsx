"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { NameCombobox, type NameOption } from "@/components/admin/NameCombobox";
import { sameName } from "@/lib/members/names";
import { cn } from "@/lib/utils";
import { PIC_OTHER_MAX } from "@/lib/validation/plans";
import { BARE } from "./cells";
import type { Choice, PicOptions } from "./pic";

/**
 * The PIC of a task or a program frame row, typed on one line. A name picked from the
 * drop list (department, cell group, church member) is linked to it; any other name is
 * kept as typed (a guest). `onSave` gets the value of `picSchema`.
 */
export function PicInput({
    name,
    options,
    label,
    onSave,
}: {
    /** The name of the saved PIC. */
    name: string | null;
    options: PicOptions;
    label: string;
    onSave: (value: string) => void;
}) {
    const t = useTranslations("Plans");
    const tg = useTranslations("Groups.kind");
    const [text, setText] = useState(name ?? "");
    const [saved, setSaved] = useState(name ?? "");
    const named = (list: Choice[], hint?: string): NameOption[] =>
        list.map((c) => ({ id: c.value, name: c.label, hint }));
    const choices = [
        ...named(options.departments, tg("ministry")),
        ...named(options.cellGroups, tg("small_group")),
        ...named(options.members),
    ];

    const save = (typed: string) => {
        const next = typed.trim();
        setText(next);
        if (next === saved) return;
        setSaved(next);
        const match = choices.find((c) => sameName(c.name, next));
        onSave(match ? match.id : next ? `o:${next}` : "");
    };

    return (
        <NameCombobox
            aria-label={label}
            placeholder="-"
            listLabel={t("picList")}
            maxLength={PIC_OTHER_MAX}
            className={cn(BARE, "h-9 pl-2")}
            options={choices}
            selectedId={choices.find((c) => sameName(c.name, saved))?.id}
            value={text}
            onValueChange={setText}
            onPick={(o) => save(o.name)}
            onBlur={() => save(text)}
            onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
            }}
        />
    );
}
