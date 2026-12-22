import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Inter for images drawn with `next/og` (link previews, the program sheet image): Latin plus
 * the Vietnamese subset so every diacritic renders. woff, because the image renderer does not
 * read woff2. Server only.
 */
export async function interFonts() {
    const dir = join(process.cwd(), "node_modules/@fontsource/inter/files");
    const load = (file: string) => readFile(join(dir, file));
    const [latin400, vi400, latin700, vi700] = await Promise.all([
        load("inter-latin-400-normal.woff"),
        load("inter-vietnamese-400-normal.woff"),
        load("inter-latin-700-normal.woff"),
        load("inter-vietnamese-700-normal.woff"),
    ]);
    return [
        { name: "Inter", data: latin400, weight: 400 as const },
        { name: "Inter", data: vi400, weight: 400 as const },
        { name: "Inter", data: latin700, weight: 700 as const },
        { name: "Inter", data: vi700, weight: 700 as const },
    ];
}
