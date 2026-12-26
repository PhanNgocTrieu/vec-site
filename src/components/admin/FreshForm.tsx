"use client";

import { useRouter } from "next/navigation";
import { Fragment } from "react";

/**
 * Around the form of every "add" page. Next.js keeps the pages just left, state included
 * (Cache Components), so without it the form still holds what was added last. Opening the page
 * again starts a new form; the browser's back button still brings back an unfinished one.
 */
export function FreshForm({ children }: { children: React.ReactNode }) {
    const { bfcacheId } = useRouter();
    return <Fragment key={bfcacheId}>{children}</Fragment>;
}
