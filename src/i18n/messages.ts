import en from "../../messages/en.json";

type Messages = { [key: string]: string | Messages };

function isObject(value: unknown): value is Messages {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep-merges `override` onto `base`. Keys missing from `override` keep the base value,
 * so a string missing from vi.json shows in English instead of as a raw key.
 */
export function mergeMessages(base: Messages, override: Messages): Messages {
    const result: Messages = { ...base };
    for (const [key, value] of Object.entries(override)) {
        const current = result[key];
        result[key] =
            isObject(current) && isObject(value)
                ? mergeMessages(current, value)
                : value;
    }
    return result;
}

/** Messages for a locale: English is the source and the fallback. */
export async function loadMessages(locale: string): Promise<Messages> {
    if (locale === "en") return en;
    const localized = (await import(`../../messages/${locale}.json`))
        .default as Messages;
    return mergeMessages(en, localized);
}
