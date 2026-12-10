"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CircleCheck, X } from "lucide-react";

/**
 * "Saved" after a server redirect with `?done=` (010 plan D7). The page checks `done`
 * against its allowed values and passes the translated message. The toast removes `done`
 * from the address (no new history entry), so a reload does not show it again, and hides
 * itself after 5 seconds unless the pointer or keyboard focus is on it.
 */
export function DoneToast({ message }: { message: string }) {
    const t = useTranslations("Admin");
    const router = useRouter();
    const pathname = usePathname();
    const params = useSearchParams();
    const [open, setOpen] = useState(true);
    const [held, setHeld] = useState(false);

    useEffect(() => {
        if (!params.has("done")) return;
        const next = new URLSearchParams(params);
        next.delete("done");
        const query = next.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, {
            scroll: false,
        });
        // Only once, for the message this page was opened with.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!open || held) return;
        const timer = setTimeout(() => setOpen(false), 5000);
        return () => clearTimeout(timer);
    }, [open, held]);

    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center md:inset-x-auto md:right-6 md:bottom-6"
        >
            {open && (
                <div
                    data-toast
                    onMouseEnter={() => setHeld(true)}
                    onMouseLeave={() => setHeld(false)}
                    onFocus={() => setHeld(true)}
                    onBlur={() => setHeld(false)}
                    className="border-line bg-surface text-ink animate-in fade-in slide-in-from-bottom-2 pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border py-3 pr-2 pl-4 shadow-lg duration-(--motion-slow)"
                >
                    <CircleCheck
                        className="text-success-dot size-5 shrink-0"
                        aria-hidden
                    />
                    <p className="font-medium">{message}</p>
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="text-ink-muted hover:bg-surface-muted focus-visible:ring-ring ml-1 flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2"
                    >
                        <X className="size-4" aria-hidden />
                        <span className="sr-only">{t("toastClose")}</span>
                    </button>
                </div>
            )}
        </div>
    );
}
