import { cn } from "@/lib/utils";

/** A progress bar, 0-100, with its value written so colour is not the only signal. */
export function ProgressBar({
    value,
    label,
    className,
}: {
    value: number;
    /** What it measures, for screen readers. */
    label: string;
    className?: string;
}) {
    const percent = Math.max(0, Math.min(100, Math.round(value)));
    return (
        <div className={cn("flex items-center gap-2", className)}>
            <div
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="bg-muted h-2 min-w-16 flex-1 overflow-hidden rounded-full"
            >
                <div
                    className={cn(
                        "h-full rounded-full",
                        percent === 100 ? "bg-success-dot" : "bg-primary",
                    )}
                    style={{ width: `${percent}%` }}
                />
            </div>
            <span className="tabular text-ink-muted w-10 text-right text-xs">
                {percent}%
            </span>
        </div>
    );
}
