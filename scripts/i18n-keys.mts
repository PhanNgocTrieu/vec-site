type Messages = { [key: string]: unknown };

/** Flattens nested messages to dotted keys: { A: { b: "x" } } → ["A.b"]. */
export function flattenKeys(messages: Messages, prefix = ""): string[] {
    return Object.entries(messages).flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return typeof value === "object" &&
            value !== null &&
            !Array.isArray(value)
            ? flattenKeys(value as Messages, path)
            : [path];
    });
}

/**
 * Compares a translation with the English source.
 * extra: keys only in the translation (an error: a typo or a removed string).
 * missing: keys not translated yet (a warning: English is shown instead).
 */
export function compareMessages(source: Messages, translation: Messages) {
    const sourceKeys = new Set(flattenKeys(source));
    const translationKeys = new Set(flattenKeys(translation));
    return {
        extra: [...translationKeys].filter((k) => !sourceKeys.has(k)).sort(),
        missing: [...sourceKeys].filter((k) => !translationKeys.has(k)).sort(),
    };
}
