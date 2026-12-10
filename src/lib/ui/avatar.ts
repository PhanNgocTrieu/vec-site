/**
 * Initials avatars (010 plan D8). Nobody has a photo, so a person shows as one or two
 * letters on a colour picked from their id: the same person always gets the same colour,
 * and renaming them does not change it.
 */

/** Number of avatar colours: --accent-1 … --accent-6 in tokens.css. */
export const AVATAR_TONES = 6;

/**
 * Up to two letters for a name. Vietnamese names put the given name last ("Nguyễn Văn
 * An" → "VA": middle and given name), which also suits "First Last" names ("John Smith" →
 * "JS"). Diacritics stay; letters are upper-cased for Vietnamese.
 */
export function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return "?";
    const picked = words.length === 1 ? words : words.slice(-2);
    return picked
        .map((w) => Array.from(w)[0] ?? "")
        .join("")
        .toLocaleUpperCase("vi");
}

/** A stable colour number (1–6) for an id. */
export function avatarTone(id: string): number {
    let hash = 0;
    for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return (hash % AVATAR_TONES) + 1;
}
