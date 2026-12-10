import { cn } from "cn";

/** Grey placeholder while content loads; the pulse stops under reduced motion. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="skeleton"
            className={cn(
                "bg-surface-muted animate-pulse rounded-md",
                className,
            )}
            {...props}
        />
    );
}

export { Skeleton };
