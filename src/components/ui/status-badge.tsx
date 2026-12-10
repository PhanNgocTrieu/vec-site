import { cn } from "@/lib/utils";
import {
    statusTone,
    type StatusDomain,
    type Tone,
} from "@/lib/ui/status-tones";

const TONE_CLASSES: Record<Tone, { badge: string; dot: string }> = {
    success: { badge: "bg-success-bg text-success-fg", dot: "bg-success-dot" },
    warning: { badge: "bg-warning-bg text-warning-fg", dot: "bg-warning-dot" },
    danger: { badge: "bg-danger-bg text-danger-fg", dot: "bg-danger-dot" },
    info: { badge: "bg-info-bg text-info-fg", dot: "bg-info-dot" },
    neutral: { badge: "bg-neutral-bg text-neutral-fg", dot: "bg-neutral-dot" },
};

/**
 * A status as a pill with a coloured dot and its label (specs/ui-system/components.md,
 * "Huy hiệu trạng thái"). The colour comes from `status-tones.ts`, never from the page;
 * the label always says the status, so colour is never the only signal.
 */
export function StatusBadge({
    domain,
    status,
    label,
    tone,
    className,
}: {
    label: string;
    className?: string;
} & (
    | { domain: StatusDomain; status: string; tone?: never }
    | { tone: Tone; domain?: never; status?: never }
)) {
    const t = tone ?? statusTone(domain!, status!);
    return (
        <span
            data-tone={t}
            className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
                TONE_CLASSES[t].badge,
                className,
            )}
        >
            <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", TONE_CLASSES[t].dot)}
            />
            {label}
        </span>
    );
}

/** A plain tag (position, kind, title): same shape, no dot, no status colour. */
export function Tag({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <span
            className={cn(
                "bg-surface-muted text-ink inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
                className,
            )}
        >
            {children}
        </span>
    );
}
