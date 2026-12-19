/**
 * Classes for native <select> and <textarea>, matching <Input> (specs/ui-system/
 * components.md, "Ô nhập và form"). Pages add only sizing (height, width).
 */
export const NATIVE_FIELD =
    "border-input bg-surface shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive rounded-md border px-3 text-[0.9375rem] outline-none focus-visible:ring-3";

/** NATIVE_FIELD plus the arrow of a <select> (see .native-select in globals.css). */
export const NATIVE_SELECT = `${NATIVE_FIELD} native-select`;
