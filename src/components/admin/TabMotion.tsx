"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type Box = { x: number; y: number; width: number; height: number };

/** Where the mark of a group was just before it moved to another entry (one commit only). */
const lastBox = new WeakMap<Element, Box>();

const groupOf = (el: Element) => el.closest("[data-slide-group]");

/** Relative to its group, so scrolling the page in between does not matter. */
function boxIn(group: Element, el: Element): Box {
    const g = group.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.x - g.x, y: r.y - g.y, width: r.width, height: r.height };
}

/**
 * The coloured mark of the current tab or menu entry: render it only inside the current
 * one (a `relative` element), within a parent marked `data-slide-group`. When another
 * entry becomes the current one, its mark slides over from the previous place (spec
 * decision 77; keyframes `slide-from` in globals.css). Decorative: `aria-current` tells
 * screen readers.
 */
export function SlideMark({ className }: { className?: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => {
        const el = ref.current;
        const group = el && groupOf(el);
        if (!el || !group) return;
        const from = lastBox.get(group);
        const to = boxIn(group, el);
        // Nothing to slide from (first load) or one end is in a folded section.
        if (from?.width && to.width) {
            el.style.setProperty("--slide-x", `${from.x - to.x}px`);
            el.style.setProperty("--slide-y", `${from.y - to.y}px`);
            el.style.setProperty("--slide-width", `${from.width}px`);
            el.style.setProperty("--slide-height", `${from.height}px`);
            el.dataset.sliding = "";
        }
        return () => {
            // The next mark mounts in this same commit; after it, the place is outdated.
            lastBox.set(group, boxIn(group, el));
            queueMicrotask(() => lastBox.delete(group));
        };
    }, []);
    return (
        <span
            ref={ref}
            aria-hidden="true"
            data-slide-mark
            className={cn("pointer-events-none absolute", className)}
        />
    );
}
