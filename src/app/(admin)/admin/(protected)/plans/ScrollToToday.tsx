"use client";

import { useEffect, useRef } from "react";

/** Scrolls the chart sideways so that today is in view when the page opens. Renders nothing. */
export function ScrollToToday({ offset }: { offset: number | null }) {
    const marker = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const box = marker.current?.closest<HTMLElement>("[data-chart-scroll]");
        if (!box || offset === null) return;
        box.scrollLeft = Math.max(0, offset - box.clientWidth / 3);
    }, [offset]);
    return <span ref={marker} hidden />;
}
