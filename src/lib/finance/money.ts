// Money in the admin (006 plan, CLAUDE.md finance rules): whole VND, never floating point
// arithmetic on fractions. Amounts fit in a JavaScript number exactly (the database caps
// them at 100 billion, far below Number.MAX_SAFE_INTEGER).

/** The largest amount the database accepts (finance tables: amount <= 100000000000). */
export const MAX_VND = 100_000_000_000;

/**
 * Reads an amount typed by a person: "1500000", "1.500.000", "1,500,000", "1 500 000",
 * with or without "đ", "₫" or "VND". Separators must split groups of three digits, so
 * "1.5" or "1,50" (decimals) are refused rather than guessed. Null when it is not a
 * whole, positive amount within MAX_VND.
 */
export function parseVnd(input: string): number | null {
    const text = input
        .trim()
        .replace(/\s*(đ|₫|vnd|vnđ)$/i, "")
        .trim();
    if (!/^(\d+|\d{1,3}([.,\s]\d{3})+)$/.test(text)) return null;
    const separators = new Set(text.replace(/\d/g, ""));
    if (separators.size > 1) return null;
    const value = Number(text.replace(/\D/g, ""));
    if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_VND) {
        return null;
    }
    return value;
}

/** An amount for display, in the reader's language: "1.500.000 ₫" or "₫1,500,000". */
export function formatVnd(amount: number, locale: string): string {
    return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0,
    }).format(amount);
}

/** An amount without the currency sign, for tables whose header says VND. */
export function formatVndNumber(amount: number, locale: string): string {
    return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
        maximumFractionDigits: 0,
    }).format(amount);
}
