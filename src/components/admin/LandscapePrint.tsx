"use client";

import { useEffect } from "react";

/**
 * Prints the current page on A4 landscape (the program sheet). The rule is added while the
 * page is shown and removed when it is left: Next keeps a left page hidden rather than
 * unmounted, so a plain <style> in the page would turn other pages landscape too.
 */
export function LandscapePrint() {
    useEffect(() => {
        const style = document.createElement("style");
        style.textContent = "@page { size: A4 landscape; }";
        document.head.append(style);
        return () => style.remove();
    }, []);
    return null;
}
