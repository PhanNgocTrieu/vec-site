// 002 plan D3: a value whose real content is not known yet. Pages show it as is, so a
// missing piece is visible; `pnpm check:launch` lists every one that is left.
export const PLACEHOLDER_EN = "[Content needed]";
export const PLACEHOLDER_VI = "[Cần nội dung]";
export const PLACEHOLDERS = [PLACEHOLDER_EN, PLACEHOLDER_VI] as const;

export function isPlaceholder(value: string): boolean {
    return PLACEHOLDERS.some((p) => value.includes(p));
}

/** The placeholder in a page's language (content files hold the English one). */
export function placeholderFor(locale: string): string {
    return locale === "vi" ? PLACEHOLDER_VI : PLACEHOLDER_EN;
}
