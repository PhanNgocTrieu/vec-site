"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

const PATH = "/admin/people";
const TYPING_PAUSE_MS = 400;

export type FilterSelect = {
    name: string;
    label: string;
    value: string;
    /** The first option: nothing filtered. */
    empty: string;
    options: { value: string; label: string }[];
};

/**
 * Search box and filters of the member list, on one line. Everything applies by itself: the
 * search after a short pause in typing, a filter as soon as it is chosen. The state lives
 * in the URL; the sort is kept, paging starts again at page 1. Where the line has no room
 * for them (phones, tablets) the filters fold behind a button.
 */
export function PeopleFilterForm({
    q,
    sort,
    selects,
    clearHref,
}: {
    q: string;
    /** The sort in the URL, sent along with the filters. */
    sort: Record<string, string>;
    selects: FilterSelect[];
    /** The same list without search and filters; null when there is nothing to clear. */
    clearHref: string | null;
}) {
    const t = useTranslations("Members");
    const router = useRouter();
    const form = useRef<HTMLFormElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [, startTransition] = useTransition();
    const active = selects.filter((s) => s.value !== "").length;
    const [open, setOpen] = useState(active > 0);

    useEffect(() => () => clearTimeout(timer.current), []);

    // The URL also changes from outside the form ("Clear filters", the back button): show
    // its values, but never touch the box someone is typing in.
    const values = JSON.stringify({
        q,
        ...Object.fromEntries(selects.map((s) => [s.name, s.value])),
    });
    useEffect(() => {
        for (const [name, value] of Object.entries(
            JSON.parse(values) as Record<string, string>,
        )) {
            const field = form.current?.elements.namedItem(name);
            if (
                (field instanceof HTMLInputElement ||
                    field instanceof HTMLSelectElement) &&
                field !== document.activeElement
            )
                field.value = value;
        }
    }, [values]);

    const apply = () => {
        clearTimeout(timer.current);
        if (!form.current) return;
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(form.current))
            if (typeof value === "string" && value.trim() !== "")
                params.set(key, value.trim());
        const query = params.toString();
        startTransition(() =>
            router.replace(query ? `${PATH}?${query}` : PATH, {
                scroll: false,
            }),
        );
    };

    return (
        <form
            ref={form}
            action={PATH}
            role="search"
            onSubmit={(event) => {
                event.preventDefault();
                apply();
            }}
            className="flex flex-wrap items-center gap-2 xl:flex-nowrap"
        >
            {Object.entries(sort).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
            ))}
            <div className="flex min-w-0 flex-1 gap-2 max-xl:basis-full">
                <div className="relative min-w-0 flex-1">
                    <Search
                        aria-hidden
                        className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                    />
                    <input
                        type="search"
                        name="q"
                        aria-label={t("search")}
                        placeholder={t("searchPlaceholder")}
                        autoComplete="off"
                        defaultValue={q}
                        onChange={() => {
                            clearTimeout(timer.current);
                            timer.current = setTimeout(apply, TYPING_PAUSE_MS);
                        }}
                        className={cn(NATIVE_FIELD, "h-10 w-full pl-9")}
                    />
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="h-10 xl:hidden"
                    aria-expanded={open}
                    aria-controls="people-filters"
                    onClick={() => setOpen(!open)}
                >
                    <SlidersHorizontal aria-hidden />
                    {t("filterButton", { count: active })}
                </Button>
            </div>
            <div
                id="people-filters"
                className={cn(
                    "w-full grid-cols-2 gap-2 sm:grid-cols-3 xl:flex xl:w-auto",
                    open ? "grid" : "hidden",
                )}
            >
                {selects.map((s) => (
                    <NativeSelect
                        key={s.name}
                        name={s.name}
                        aria-label={s.label}
                        defaultValue={s.value}
                        onChange={apply}
                        className={cn(
                            "w-full min-w-0 pr-7 pl-2.5 text-sm xl:w-auto xl:max-w-36",
                            s.value && "border-gold bg-gold-soft font-medium",
                        )}
                    >
                        <option value="">{s.empty}</option>
                        {s.options.map((o) => (
                            <option key={o.value} value={o.value}>
                                {o.label}
                            </option>
                        ))}
                    </NativeSelect>
                ))}
                {clearHref && (
                    <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-10"
                    >
                        <Link
                            href={clearHref}
                            aria-label={t("clear")}
                            title={t("clear")}
                        >
                            <X aria-hidden />
                        </Link>
                    </Button>
                )}
            </div>
        </form>
    );
}
