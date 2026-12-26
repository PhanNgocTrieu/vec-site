"use client";

import { useRouter } from "next/navigation";
import { Fragment } from "react";

/**
 * Around the form of every add and edit page. Next.js keeps the pages just left, state
 * included (Cache Components): without it an add page still holds what was added last, and an
 * edit page the old values, which would then overwrite someone else's change. Opening the page
 * again starts from what the server sent; the browser's back button still brings back an
 * unfinished form.
 */
export function FreshForm({ children }: { children: React.ReactNode }) {
    const { bfcacheId } = useRouter();
    return <Fragment key={bfcacheId}>{children}</Fragment>;
}
