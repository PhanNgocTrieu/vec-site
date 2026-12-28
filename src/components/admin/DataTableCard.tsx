import { cn } from "@/lib/utils";

/**
 * The frame of every admin list (specs/ui-system/components.md, "Bảng"): a card with the
 * list's title and count, filters and search on the right, then the table (wide screens)
 * and the card list (phones), passed as `table` and `cards` (010 plan D6). Without rows,
 * `empty` replaces both.
 */
export function DataTableCard({
    title,
    count,
    tools,
    actions,
    table,
    cards,
    empty,
    footer,
    headingId,
    className,
}: {
    title: string;
    count?: number;
    /** Filters and search, wrapping under the title on small screens. */
    tools?: React.ReactNode;
    /** The add button ("+"), at the right end of the header: adding always goes through a button. */
    actions?: React.ReactNode;
    table?: React.ReactNode;
    cards?: React.ReactNode;
    /** Shown instead of the rows when there are none. */
    empty?: React.ReactNode;
    footer?: React.ReactNode;
    headingId?: string;
    className?: string;
}) {
    return (
        <section
            aria-labelledby={headingId}
            className={cn(
                "border-line bg-surface shadow-card rounded-card border",
                className,
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 md:px-6">
                <h2
                    id={headingId}
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {title}
                    {count !== undefined && (
                        <span className="text-ink-muted tabular font-sans text-base font-medium">
                            {" "}
                            · {count}
                        </span>
                    )}
                </h2>
                {(tools || actions) && (
                    <div className="flex flex-wrap items-center gap-2">
                        {tools}
                        {actions}
                    </div>
                )}
            </div>
            {empty ?? (
                <>
                    {table && <div className="hidden md:block">{table}</div>}
                    {cards && (
                        <div className={cn(table && "md:hidden")}>{cards}</div>
                    )}
                </>
            )}
            {footer && (
                <div className="border-line flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 md:px-6">
                    {footer}
                </div>
            )}
        </section>
    );
}

/** The phone version of a list: one small card per row, divided by lines. */
export function RowCards({ children }: { children: React.ReactNode }) {
    return <ul className="divide-line divide-y border-t">{children}</ul>;
}

export function RowCard({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <li data-row className={cn("flex flex-col gap-2 px-4 py-3", className)}>
            {children}
        </li>
    );
}
