import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
    invited: "bg-brand-gold/15 text-brand-gold-text",
    active: "bg-success/10 text-success",
    disabled: "bg-muted text-muted-foreground",
};

/** A user's status (invited, active, disabled) as a small coloured label. */
export function StatusBadge({
    status,
    label,
}: {
    status: string;
    label: string;
}) {
    return (
        <span
            className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                STATUS_STYLES[status],
            )}
        >
            {label}
        </span>
    );
}
