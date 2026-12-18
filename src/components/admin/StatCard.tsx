import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A figure on the dashboard (specs/ui-system/components.md, "Thẻ số liệu"): an icon in a
 * soft gold circle, the label, the number in the heading font and an optional note. The
 * whole card is a link when `href` is given.
 */
export function StatCard({
    icon: Icon,
    label,
    value,
    note,
    href,
}: {
    icon: LucideIcon;
    label: string;
    value: React.ReactNode;
    note?: string;
    href?: string;
}) {
    const body = (
        <>
            <span
                aria-hidden="true"
                className="bg-gold-soft text-heading flex size-12 shrink-0 items-center justify-center rounded-full"
            >
                <Icon className="size-6" strokeWidth={1.75} />
            </span>
            {/* The number scales with the card's own width (cqi), so a long amount fits
                three cards side by side next to the sidebar; it wraps rather than clips. */}
            <span className="@container flex min-w-0 flex-1 flex-col">
                <span className="text-ink font-medium">{label}</span>
                <span
                    className="font-heading text-heading tabular text-[clamp(1.375rem,13cqi,2.25rem)] leading-tight font-semibold [overflow-wrap:anywhere]"
                    data-stat-value
                >
                    {value}
                </span>
                {note && <span className="text-ink-muted text-sm">{note}</span>}
            </span>
        </>
    );
    const classes =
        "border-line bg-surface shadow-card flex items-start gap-4 rounded-card border p-5 md:p-6";
    return href ? (
        <Link
            href={href}
            className={cn(
                classes,
                "focus-visible:ring-ring transition-[box-shadow,transform] duration-(--motion-base) outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-offset-2",
            )}
        >
            {body}
        </Link>
    ) : (
        <div className={classes}>{body}</div>
    );
}
