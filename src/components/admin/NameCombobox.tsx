"use client";

import { ChevronDown } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Input } from "@/components/ui/input";
import { nameMatches } from "@/lib/members/names";
import { cn } from "@/lib/utils";

/** One name to choose. `hint` tells it apart ("Department"); an empty id is "no one". */
export type NameOption = { id: string; name: string; hint?: string };

/** Ten rows of 2.25rem and the padding; the rest scrolls. */
const MAX_HEIGHT_REM = 23;
const MIN_WIDTH_REM = 16;
/** Space kept to the field and to the edges of the screen (px). */
const GAP = 4;

/** Puts the list under the field, or above it when there is more room there. */
function place(list: HTMLElement, field: HTMLElement) {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const at = field.getBoundingClientRect();
    // What the keyboard of a phone leaves visible.
    const view = window.visualViewport;
    const top = view?.offsetTop ?? 0;
    const bottom = top + (view?.height ?? window.innerHeight);
    const below = bottom - at.bottom - 2 * GAP;
    const above = at.top - top - 2 * GAP;
    const wanted = Math.min(list.scrollHeight + 2, MAX_HEIGHT_REM * rem);
    const up = below < wanted && above > below;
    const screen = document.documentElement.clientWidth;
    const width = Math.min(
        Math.max(at.width, MIN_WIDTH_REM * rem),
        screen - 2 * GAP,
    );
    Object.assign(list.style, {
        width: `${width}px`,
        left: `${Math.max(GAP, Math.min(at.left, screen - width - GAP))}px`,
        top: up ? "auto" : `${at.bottom + GAP}px`,
        bottom: up ? `${window.innerHeight - at.top + GAP}px` : "auto",
        maxHeight: `${Math.min(MAX_HEIGHT_REM * rem, Math.max(up ? above : below, 0))}px`,
    });
}

/**
 * A text field with a drop list of names under it (owner, 2027-01-02): click or type to open
 * it, type to search (accents optional), ten names at most in view and the rest by scrolling.
 * The list lies over everything (popover), so neither a table nor a popup cuts it off.
 *
 * The caller holds the text, so a name outside the list can stay; `strict` is for fields
 * where only a name of the list counts. To choose by id, use `PersonSelect`.
 */
export function NameCombobox({
    options,
    value,
    query = value,
    onValueChange,
    onPick,
    listLabel,
    strict = false,
    emptyText,
    selectedId,
    wrapperClassName,
    chevronClassName,
    className,
    onBlur,
    onKeyDown,
    ...props
}: Omit<
    React.ComponentProps<typeof Input>,
    "value" | "onChange" | "list" | "role" | "type"
> & {
    options: NameOption[];
    value: string;
    /** The part of the text to search for; all of it unless told otherwise. */
    query?: string;
    onValueChange: (text: string) => void;
    onPick: (option: NameOption) => void;
    /** Accessible name of the list. */
    listLabel: string;
    strict?: boolean;
    /** Shown in place of the list when no name matches. */
    emptyText?: string;
    selectedId?: string;
    wrapperClassName?: string;
    chevronClassName?: string;
}) {
    const id = useId();
    const field = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    /** Opened on a filled field it shows every name, until something is typed. */
    const [typed, setTyped] = useState(false);
    const [active, setActive] = useState(-1);

    const shown = !open
        ? []
        : typed
          ? options.filter((o) => nameMatches(o.name, query))
          : options;
    const listed = shown.length > 0;
    const visible = open && (listed || emptyText !== undefined);

    useLayoutEffect(() => {
        const box = list.current;
        const anchor = field.current;
        if (!visible || !box || !anchor) return;
        if (!box.matches(":popover-open")) box.showPopover();
        const update = () => place(box, anchor);
        update();
        const view = window.visualViewport;
        // Captured: a table or a popup may be what scrolls.
        window.addEventListener("scroll", update, true);
        window.addEventListener("resize", update);
        view?.addEventListener("resize", update);
        view?.addEventListener("scroll", update);
        return () => {
            window.removeEventListener("scroll", update, true);
            window.removeEventListener("resize", update);
            view?.removeEventListener("resize", update);
            view?.removeEventListener("scroll", update);
        };
    }, [visible, shown.length]);

    // Keeps the row reached with the keyboard in view, without moving the page.
    useLayoutEffect(() => {
        const box = list.current;
        const row = box?.querySelector<HTMLElement>("[data-active]");
        if (!visible || !box || !row) return;
        const end = row.offsetTop + row.offsetHeight;
        if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop - 4;
        else if (end > box.scrollTop + box.clientHeight)
            box.scrollTop = end - box.clientHeight + 4;
    }, [visible, active]);

    const show = () => {
        if (open) return;
        setTyped(false);
        setActive(
            selectedId ? options.findIndex((o) => o.id === selectedId) : -1,
        );
        setOpen(true);
    };
    const close = () => {
        setOpen(false);
        setActive(-1);
    };
    const pick = (option: NameOption) => {
        close();
        onPick(option);
    };

    /** Whether the key was for the list. */
    const handleKey = (e: React.KeyboardEvent) => {
        // Enter also ends a word in Vietnamese input methods.
        if (e.nativeEvent.isComposing) return true;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) show();
            else if (listed) {
                const step = e.key === "ArrowDown" ? 1 : -1;
                const from = active === -1 && step === -1 ? 0 : active;
                setActive((from + step + shown.length) % shown.length);
            }
            return true;
        }
        if (!visible) return false;
        if (e.key === "Escape") {
            e.preventDefault();
            close();
            return true;
        }
        if (e.key !== "Enter") return false;
        const option =
            shown[active] ??
            (strict && typed && shown.length === 1 ? shown[0] : undefined);
        if (!option && !strict) return false;
        e.preventDefault();
        if (option) pick(option);
        return true;
    };

    return (
        <div ref={field} className={cn("relative min-w-0", wrapperClassName)}>
            <Input
                autoComplete="off"
                {...props}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={visible && listed}
                aria-controls={visible && listed ? `${id}-list` : undefined}
                aria-activedescendant={
                    visible && shown[active] ? `${id}-${active}` : undefined
                }
                className={cn("pr-8", className)}
                value={value}
                onChange={(e) => {
                    onValueChange(e.target.value);
                    setTyped(true);
                    setActive(-1);
                    setOpen(true);
                }}
                onClick={show}
                onBlur={(e) => {
                    close();
                    onBlur?.(e);
                }}
                onKeyDown={(e) => {
                    if (!handleKey(e)) onKeyDown?.(e);
                }}
            />
            <ChevronDown
                aria-hidden
                className={cn(
                    "text-ink-muted pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2",
                    chevronClassName,
                )}
            />
            {visible && (
                <div
                    ref={list}
                    popover="manual"
                    data-name-list
                    // Keeps the focus in the field.
                    onMouseDown={(e) => e.preventDefault()}
                    className="border-line bg-popover text-popover-foreground animate-in fade-in-0 fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-md border p-1 text-left text-sm font-normal duration-(--motion-fast)"
                >
                    {listed ? (
                        <ul
                            id={`${id}-list`}
                            role="listbox"
                            aria-label={listLabel}
                        >
                            {shown.map((o, i) => (
                                <li
                                    key={o.id}
                                    id={`${id}-${i}`}
                                    role="option"
                                    aria-selected={
                                        selectedId !== undefined
                                            ? o.id === selectedId
                                            : i === active
                                    }
                                    data-active={i === active || undefined}
                                    // Not "enter": the list also moves under a still mouse.
                                    onMouseMove={() => setActive(i)}
                                    onClick={() => pick(o)}
                                    className={cn(
                                        "flex min-h-9 cursor-pointer items-center gap-2.5 rounded px-2 py-1",
                                        i === active && "bg-surface-muted",
                                        o.id !== "" &&
                                            o.id === selectedId &&
                                            "font-semibold",
                                    )}
                                >
                                    {o.id !== "" && (
                                        <InitialsAvatar
                                            id={o.id}
                                            name={o.name}
                                            size="sm"
                                            className="size-6 text-[0.625rem]"
                                        />
                                    )}
                                    <span
                                        className={cn(
                                            "min-w-0 flex-1 break-words",
                                            o.id === "" && "text-ink-muted",
                                        )}
                                    >
                                        {o.name}
                                    </span>
                                    {o.hint && (
                                        <span className="text-ink-muted max-w-1/2 shrink-0 text-right text-xs font-normal">
                                            {o.hint}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p
                            aria-live="polite"
                            className="text-ink-muted px-2 py-2"
                        >
                            {emptyText}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
