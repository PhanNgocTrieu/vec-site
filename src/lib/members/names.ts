/** Whether two typed names are the same, ignoring case and outer spaces. */
export const sameName = (a: string, b: string) =>
    a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Without case and accents: "Trần Đức" → "tran duc". */
const fold = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replaceAll("đ", "d");

/** Whether a name holds every word typed, ignoring case and accents. */
export const nameMatches = (name: string, typed: string) => {
    const folded = fold(name);
    return fold(typed)
        .split(/\s+/)
        .every((word) => folded.includes(word));
};
