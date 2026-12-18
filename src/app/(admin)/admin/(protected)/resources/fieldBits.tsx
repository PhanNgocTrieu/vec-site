"use client";

import type { FieldErrors, FieldValues, Path } from "react-hook-form";

/** Error text and aria wiring for one field of a content form (keys under `Content.errors`). */
export function fieldBits<T extends FieldValues>(
    errors: FieldErrors<T>,
    tc: (key: string) => string,
) {
    const message = (name: Path<T>) =>
        errors[name]?.message as string | undefined;
    return {
        error: (name: Path<T>) =>
            message(name) && (
                <p id={`${name}-error`} className="text-destructive text-sm">
                    {tc(`errors.${message(name)}`)}
                </p>
            ),
        invalid: (name: Path<T>) =>
            message(name)
                ? {
                      "aria-invalid": true as const,
                      "aria-describedby": `${name}-error`,
                  }
                : {},
    };
}
