import * as React from "react";
import { cn } from "@/lib/utils";
import { NATIVE_SELECT } from "@/components/ui/native-field";

/**
 * The one dropdown of the admin: a native <select> (works with the keyboard, on phones and
 * with react-hook-form's `register`) whose arrow sits inside the field, clear of the border.
 * Pages add only sizing (`h-10 w-full`), never their own arrow or border.
 */
function NativeSelect({
    className,
    ref,
    ...props
}: React.ComponentProps<"select">) {
    return (
        <select
            ref={ref}
            data-slot="native-select"
            className={cn(NATIVE_SELECT, "h-10", className)}
            {...props}
        />
    );
}

export { NativeSelect };
