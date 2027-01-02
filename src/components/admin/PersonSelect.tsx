"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { NameCombobox, type NameOption } from "@/components/admin/NameCombobox";
import { sameName } from "@/lib/members/names";

/**
 * Chooses one name of a list by its id, in the drop list of `NameCombobox`. Text that is not
 * a name of the list goes back to the last choice on leaving the field; an emptied field
 * means no one, as does the first row (`none`).
 */
export function PersonSelect({
    options,
    value,
    onChange,
    none,
    onlyPicked = false,
    onBlur,
    ...props
}: Omit<
    React.ComponentProps<typeof NameCombobox>,
    | "value"
    | "query"
    | "onValueChange"
    | "onPick"
    | "listLabel"
    | "strict"
    | "emptyText"
    | "selectedId"
> & {
    options: NameOption[];
    /** The id chosen; "" for no one. */
    value: string;
    onChange: (id: string) => void;
    /** What "no one" is called; also shown in the empty field. */
    none: string;
    /** Only a row picked counts: for a field that saves at once in a popup one may close. */
    onlyPicked?: boolean;
}) {
    const t = useTranslations("PersonPicker");
    /** What is being typed; null when the field shows the choice. */
    const [text, setText] = useState<string | null>(null);
    const chosen = options.find((o) => o.id === value);

    const choose = (id: string) => {
        setText(null);
        if (id !== value) onChange(id);
    };

    return (
        <NameCombobox
            placeholder={none}
            {...props}
            strict
            options={
                value && !text?.trim()
                    ? [{ id: "", name: none }, ...options]
                    : options
            }
            selectedId={value}
            value={text ?? chosen?.name ?? ""}
            listLabel={t("list")}
            emptyText={t("noneFound")}
            onValueChange={setText}
            onPick={(o) => choose(o.id)}
            onBlur={(e) => {
                onBlur?.(e);
                if (text === null) return;
                const match = options.find((o) => sameName(o.name, text));
                if (onlyPicked) setText(null);
                else if (!text.trim()) choose("");
                else choose(match ? match.id : value);
            }}
        />
    );
}
