import Link from "next/link";
import { ChevronRight, House } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

/**
 * Top of an admin page (specs/ui-system/patterns.md): breadcrumb on child pages, the page
 * title, one line of description and the page's actions (at most one primary button).
 * Pages pass their own crumbs, since only they know the person's or group's name (D10).
 */
export async function PageHeader({
    title,
    description,
    crumbs,
    actions,
    leading,
    meta,
    className,
}: {
    title: React.ReactNode;
    description?: React.ReactNode;
    /** Parent pages, home excluded; the current page is added from `title`. */
    crumbs?: Crumb[];
    actions?: React.ReactNode;
    /** Shown before the title (a large avatar on detail pages). */
    leading?: React.ReactNode;
    /** Badges and tags under the title. */
    meta?: React.ReactNode;
    className?: string;
}) {
    const t = await getTranslations("Admin");
    return (
        <header className={cn("flex flex-col gap-4", className)}>
            {crumbs && crumbs.length > 0 && (
                <nav aria-label={t("breadcrumb")}>
                    <ol className="text-ink-muted flex flex-wrap items-center gap-1.5 text-sm">
                        <li className="flex items-center">
                            <Link
                                href="/admin"
                                className="hover:text-heading flex items-center rounded-sm"
                            >
                                <House className="size-4" aria-hidden />
                                <span className="sr-only">
                                    {t("dashboardTitle")}
                                </span>
                            </Link>
                        </li>
                        {crumbs.map((c) => (
                            <li
                                key={`${c.href}-${c.label}`}
                                className="flex min-w-0 items-center gap-1.5"
                            >
                                <ChevronRight
                                    className="size-3.5 shrink-0"
                                    aria-hidden
                                />
                                {c.href ? (
                                    <Link
                                        href={c.href}
                                        className="hover:text-heading min-w-0 break-words"
                                    >
                                        {c.label}
                                    </Link>
                                ) : (
                                    <span className="min-w-0 break-words">
                                        {c.label}
                                    </span>
                                )}
                            </li>
                        ))}
                        <li className="flex min-w-0 items-center gap-1.5">
                            <ChevronRight
                                className="size-3.5 shrink-0"
                                aria-hidden
                            />
                            <span
                                aria-current="page"
                                className="text-ink min-w-0 font-medium break-words"
                            >
                                {title}
                            </span>
                        </li>
                    </ol>
                </nav>
            )}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                    {leading}
                    <div className="flex min-w-0 flex-col gap-1">
                        <h1 className="font-heading text-heading text-[1.75rem] leading-tight font-semibold break-words md:text-3xl">
                            {title}
                        </h1>
                        {description && (
                            <p className="text-ink-muted">{description}</p>
                        )}
                        {meta && (
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                {meta}
                            </div>
                        )}
                    </div>
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}
            </div>
        </header>
    );
}
