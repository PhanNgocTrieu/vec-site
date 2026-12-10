import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Nothing to show yet (specs/ui-system/components.md, "Trạng thái trống"): an icon in a
 * soft gold circle, a title, what to do next, and an action when the viewer may take it.
 */
export function EmptyState({
    icon: Icon = Inbox,
    title,
    body,
    action,
    headingLevel = "h2",
    className,
}: {
    icon?: LucideIcon;
    title: string;
    body?: React.ReactNode;
    action?: React.ReactNode;
    /** h1 on a page with nothing else (forbidden, not found). */
    headingLevel?: "h1" | "h2" | "h3";
    className?: string;
}) {
    const Heading = headingLevel;
    return (
        <div
            data-empty-state
            className={cn(
                "flex flex-col items-center gap-3 px-4 py-10 text-center",
                className,
            )}
        >
            <span
                aria-hidden="true"
                className="bg-gold-soft text-heading flex size-16 items-center justify-center rounded-full"
            >
                <Icon className="size-8" strokeWidth={1.75} />
            </span>
            <Heading
                className={cn(
                    "text-heading font-semibold",
                    headingLevel === "h1"
                        ? "font-heading text-2xl"
                        : "font-sans text-base",
                )}
            >
                {title}
            </Heading>
            {body && <p className="text-ink-muted max-w-md">{body}</p>}
            {action && <div className="mt-2">{action}</div>}
        </div>
    );
}
