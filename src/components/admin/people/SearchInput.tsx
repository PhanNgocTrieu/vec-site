"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * Search box of a GET filter form. Typing updates the URL after a short pause (the server
 * renders the new results); Enter submits the form as usual, so it also works without
 * JavaScript. Every other field of the form is kept; paging starts again at page 1.
 */
export function SearchInput({
    id,
    name,
    defaultValue,
    delayMs = 400,
    ...props
}: {
    id: string;
    name: string;
    defaultValue?: string;
    delayMs?: number;
} & Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "id" | "name" | "defaultValue" | "onChange"
>) {
    const router = useRouter();
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [, startTransition] = useTransition();

    useEffect(() => () => clearTimeout(timer.current), []);

    return (
        <input
            {...props}
            id={id}
            name={name}
            type="search"
            defaultValue={defaultValue}
            onChange={(event) => {
                const form = event.currentTarget.form;
                clearTimeout(timer.current);
                timer.current = setTimeout(() => {
                    if (!form) return;
                    const params = new URLSearchParams();
                    for (const [key, value] of new FormData(form)) {
                        if (typeof value === "string" && value.trim() !== "") {
                            params.set(key, value.trim());
                        }
                    }
                    params.delete("page");
                    const path = new URL(form.action).pathname;
                    const query = params.toString();
                    startTransition(() =>
                        router.replace(query ? `${path}?${query}` : path, {
                            scroll: false,
                        }),
                    );
                }, delayMs);
            }}
        />
    );
}
