import { codeFromName } from "@/lib/code";

/**
 * The stable code of a new title (titles.code), made from its English name. Codes are
 * never shown and never change when the title is renamed; they only have to be unique.
 */
export function titleCode(nameEn: string, taken: Iterable<string>): string {
    return codeFromName(nameEn, taken, "title");
}
