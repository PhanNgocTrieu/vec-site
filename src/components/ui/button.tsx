import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";

/**
 * Buttons (specs/ui-system/components.md, "Nút"): pill shaped on the public site, softly
 * rounded and flat in the admin (--button-radius, tokens.css); one primary per block.
 * `pending` disables the button while an action runs, so it cannot be sent twice (010 plan
 * section 4), and keeps its width with a spinner in front of the label.
 */
const buttonVariants = cva(
    "group/button inline-flex shrink-0 items-center justify-center rounded-(--button-radius) border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-(--motion-fast) outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default:
                    "bg-primary text-primary-foreground shadow-xs hover:bg-navy-strong",
                outline:
                    "border-line bg-surface text-heading shadow-xs hover:bg-surface-muted aria-expanded:bg-surface-muted",
                secondary:
                    "bg-surface-muted text-heading hover:bg-gold-soft aria-expanded:bg-gold-soft",
                ghost: "text-heading hover:bg-surface-muted aria-expanded:bg-surface-muted",
                destructive:
                    "border-danger-fg/20 bg-danger-bg text-danger-fg hover:bg-danger-fg/15 focus-visible:ring-danger-fg",
                link: "text-gold-text underline-offset-4 hover:underline",
            },
            size: {
                default:
                    "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
                xs: "h-7 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
                sm: "h-9 gap-1.5 px-3 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-3.5",
                lg: "h-12 gap-2 px-6 text-base",
                icon: "size-10",
                "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
                "icon-sm": "size-9",
                "icon-lg": "size-12",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    },
);

function Button({
    className,
    variant = "default",
    size = "default",
    asChild = false,
    pending = false,
    disabled,
    children,
    ...props
}: React.ComponentProps<"button"> &
    VariantProps<typeof buttonVariants> & {
        asChild?: boolean;
        /** An action is running: disabled, `aria-busy`, spinner before the label. */
        pending?: boolean;
    }) {
    const Comp = asChild ? Slot.Root : "button";

    return (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(buttonVariants({ variant, size, className }))}
            disabled={disabled || pending}
            aria-busy={pending || undefined}
            {...props}
        >
            {pending && !asChild ? (
                <>
                    <LoaderCircle className="animate-spin" aria-hidden />
                    {children}
                </>
            ) : (
                children
            )}
        </Comp>
    );
}

export { Button, buttonVariants };
