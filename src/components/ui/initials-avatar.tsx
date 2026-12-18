import { cn } from "@/lib/utils";
import { avatarTone, initials } from "@/lib/ui/avatar";

const TONE_BG = [
    "bg-accent-1",
    "bg-accent-2",
    "bg-accent-3",
    "bg-accent-4",
    "bg-accent-5",
    "bg-accent-6",
] as const;

const SIZES = {
    sm: "size-6 text-[0.625rem]",
    md: "size-8 text-xs",
    lg: "size-10 text-sm",
    xl: "size-16 text-xl",
} as const;

/**
 * A person as their initials on a stable colour (010 plan D8), or their photo when they
 * have one (`src`, admin users only: spec 3.7). Decorative: the name is always written
 * next to it, so it is hidden from screen readers. Admin and portal only, never on
 * public pages.
 */
export function InitialsAvatar({
    id,
    name,
    size = "md",
    src,
    className,
}: {
    id: string;
    name: string;
    /** Address of the photo (avatarSrc()); initials when missing. */
    src?: string;
    size?: keyof typeof SIZES;
    className?: string;
}) {
    if (src) {
        return (
            // A small private photo from our own route: next/image would add nothing.
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={src}
                alt=""
                aria-hidden="true"
                className={cn(
                    "bg-surface-muted shrink-0 rounded-full object-cover",
                    SIZES[size],
                    className,
                )}
            />
        );
    }
    return (
        <span
            aria-hidden="true"
            className={cn(
                "text-primary-foreground inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none",
                TONE_BG[avatarTone(id) - 1],
                SIZES[size],
                className,
            )}
        >
            {initials(name)}
        </span>
    );
}
