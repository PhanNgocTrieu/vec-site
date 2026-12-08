/**
 * A stable code made from an English name: lowercase letters and "_", starting with a
 * letter (the check on titles.code and milestone_types.code). Codes are never shown and
 * never change when the name does; they only have to be unique. `fallback` is used when
 * the name has no Latin letters.
 */
export function codeFromName(
    nameEn: string,
    taken: Iterable<string>,
    fallback: string,
): string {
    const used = new Set(taken);
    const base =
        nameEn
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/đ/gi, "d")
            .toLowerCase()
            .replace(/[^a-z]+/g, "_")
            .replace(/^_+|_+$/g, "") || fallback;
    if (!used.has(base)) return base;
    // Digits are not allowed in codes: add a letter suffix (_b, _c, ..., _z, _ba, ...).
    for (let n = 1; ; n++) {
        const candidate = `${base}_${letters(n)}`;
        if (!used.has(candidate)) return candidate;
    }
}

/** 1 → "b", 25 → "z", 26 → "ba": n in base 26 with the digits a–z (never a leading "a"). */
function letters(n: number): string {
    let out = "";
    let rest = n;
    while (rest > 0) {
        out = String.fromCharCode(97 + (rest % 26)) + out;
        rest = Math.floor(rest / 26);
    }
    return out;
}
