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
    const done = percent === 100;
    return (
        <div className={cn("flex max-w-lg items-center gap-3", className)}>
            <div
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="bg-line/70 h-3 min-w-20 flex-1 overflow-hidden rounded-full"
            >
                <div
                    className={cn(
                        "h-full rounded-full transition-[width] duration-(--motion-fast)",
                        done ? "bg-success-dot" : "bg-primary",
                    )}
                    // A started bar never shrinks to a dot.
                    style={{
                        width: `${percent}%`,
                        minWidth: percent > 0 ? "0.75rem" : undefined,
                    }}
                />
            </div>
            <span
                className={cn(
                    "tabular w-11 text-right text-sm font-semibold",
                    done ? "text-success-fg" : "text-heading",
                )}
            >
                {percent}%
            </span>
        </div>
    );
}
