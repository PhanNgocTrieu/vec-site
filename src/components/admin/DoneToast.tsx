"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CircleCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Saved" after a server redirect with `?done=` (010 plan D7). The page passes the
 * translated message for each `done` value it allows; anything else shows nothing. The
 * toast removes `done` from the address (no new history entry), so a reload does not show
 * it again, and hides itself after 5 seconds unless the pointer or keyboard focus is on
 * it. The page renders it on every load: it keeps its message while `done` leaves the
 * address, and shows the next one when an action redirects to the same page again.
 */
export function DoneToast({ messages }: { messages: Record<string, string> }) {
    const t = useTranslations("Admin");
    const router = useRouter();
    const pathname = usePathname();
    const params = useSearchParams();
    const done = params.get("done");
    const [seen, setSeen] = useState<string | null>(null);
    // A new object for each message, so the same text twice restarts the timer.
    const [shown, setShown] = useState<{
        text: string;
        leaving?: boolean;
    } | null>(null);
    const leave = () => setShown((s) => s && { ...s, leaving: true });
    const [held, setHeld] = useState(false);

    // A new `done` in the address: show its message (state adjusted during render).
    if (done !== seen) {
        setSeen(done);
        if (done && Object.hasOwn(messages, done)) {
            setShown({ text: messages[done] });
        }
    }

    useEffect(() => {
        if (done === null) return;
        const next = new URLSearchParams(params);
        next.delete("done");
        const query = next.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, {
            scroll: false,
        });
    }, [done, params, pathname, router]);

    useEffect(() => {
        if (!shown || shown.leaving || held) return;
        const timer = setTimeout(
            () => setShown((s) => s && { ...s, leaving: true }),
            5000,
        );
        return () => clearTimeout(timer);
    }, [shown, held]);

    // Rendered only while shown, so a page has no empty status region afterwards.
    if (!shown) return null;
    return (
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center md:inset-x-auto md:right-6 md:bottom-6">
            <div
                data-toast
                // Removed once it has faded out.
                onAnimationEnd={() => shown.leaving && setShown(null)}
                onMouseEnter={() => setHeld(true)}
                onMouseLeave={() => setHeld(false)}
                onFocus={() => setHeld(true)}
                onBlur={() => setHeld(false)}
                className={cn(
                    "border-line bg-surface text-ink pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border py-3 pr-2 pl-4 shadow-lg ease-out",
                    shown.leaving
                        ? "animate-out fade-out slide-out-to-bottom-2 fill-mode-forwards duration-(--motion-base)"
                        : "animate-in fade-in slide-in-from-bottom-4 duration-(--motion-slow)",
                )}
            >
                <CircleCheck
                    className="text-success-dot size-5 shrink-0"
                    aria-hidden
                />
                <p role="status" className="font-medium">
                    {shown.text}
                </p>
                <button
                    type="button"
                    onClick={leave}
                    className="text-ink-muted hover:bg-surface-muted focus-visible:ring-ring ml-1 flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2"
                >
                    <X className="size-4" aria-hidden />
                    <span className="sr-only">{t("toastClose")}</span>
                </button>
            </div>
        </div>
    );
}
