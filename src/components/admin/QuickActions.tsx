import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

export type QuickAction = {
    href: string;
    icon: LucideIcon;
    label: string;
    description: string;
};

/**
 * Shortcuts (specs/ui-system/components.md, "Thao tác nhanh"): one row each with an icon,
 * a name, one line of description and an arrow. The caller filters them by permission.
 */
export function QuickActions({
    title,
    actions,
}: {
    title: string;
    actions: QuickAction[];
}) {
    return (
        <section
            aria-labelledby="quick-actions"
            className="border-line bg-surface shadow-card rounded-card flex flex-col gap-3 border p-5 md:p-6"
        >
            <h2
                id="quick-actions"
                className="text-ink-muted font-sans text-xs font-semibold tracking-wide uppercase"
            >
                {title}
            </h2>
            <ul className="flex flex-col gap-2">
                {actions.map((a) => (
                    <li key={a.href}>
                        <Link
                            href={a.href}
                            className="border-line hover:bg-surface-muted focus-visible:ring-ring flex items-center gap-3 rounded-md border px-4 py-3 transition-colors outline-none focus-visible:ring-2"
                        >
                            <a.icon
                                className="text-heading size-5 shrink-0"
                                aria-hidden
                            />
                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="text-ink font-semibold">
                                    {a.label}
                                </span>
                                <span className="text-ink-muted text-sm">
                                    {a.description}
                                </span>
                            </span>
                            <ChevronRight
                                className="text-ink-muted size-4 shrink-0"
                                aria-hidden
                            />
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
