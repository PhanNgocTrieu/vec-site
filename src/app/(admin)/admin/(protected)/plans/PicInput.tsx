"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PIC_OTHER_MAX } from "@/lib/validation/plans";
import { BARE } from "./cells";
import type { PicOptions } from "./pic";

const same = (a: string, b: string) =>
    a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * The PIC of a task or a program frame row, typed on one line. A name picked from the
 * suggestions (department, cell group, church member) is linked to it; any other name is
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
    const list = useId();
    const [text, setText] = useState(name ?? "");
    const [saved, setSaved] = useState(name ?? "");
    const [focused, setFocused] = useState(false);
    const choices = [
        ...options.departments,
        ...options.cellGroups,
        ...options.members,
    ];

    const save = () => {
        setFocused(false);
        const next = text.trim();
        setText(next);
        if (next === saved) return;
        setSaved(next);
        const match = choices.find((c) => same(c.label, next));
        onSave(match ? match.value : next ? `o:${next}` : "");
    };

    return (
        <>
            <Input
                aria-label={label}
                placeholder="-"
                list={list}
                autoComplete="off"
                maxLength={PIC_OTHER_MAX}
                className={cn(BARE, "h-9 w-full min-w-0 px-2")}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={save}
                onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                }}
            />
            {/* Only for the field in use: a long member list on every row adds up. */}
            <datalist id={list}>
                {focused &&
                    choices.map((c) => (
                        <option key={c.value} value={c.label} />
                    ))}
            </datalist>
        </>
    );
}
