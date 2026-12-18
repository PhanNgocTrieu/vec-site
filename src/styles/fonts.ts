import {
    Be_Vietnam_Pro,
    Inter,
    Lora,
    Playfair_Display,
} from "next/font/google";

/** Inter with the Vietnamese subset, so every diacritic renders in the same font. */
export const inter = Inter({
    subsets: ["latin", "vietnamese"],
    variable: "--font-inter",
    display: "swap",
});

/** Lora for headings and large numbers (010, owner's choice 2026-12-10), Vietnamese subset. */
export const lora = Lora({
    subsets: ["latin", "vietnamese"],
    weight: ["500", "600", "700"],
    variable: "--font-lora",
    display: "swap",
});

/** Admin headings (owner's design, 2026-12-18): Playfair Display, Vietnamese subset. */
export const playfair = Playfair_Display({
    subsets: ["latin", "vietnamese"],
    weight: ["500", "600", "700"],
    variable: "--font-playfair",
    display: "swap",
});

/** Fallback for Vietnamese in the admin; only downloaded if a glyph is missing above it. */
export const beVietnam = Be_Vietnam_Pro({
    subsets: ["latin", "vietnamese"],
    weight: ["400", "500", "600"],
    variable: "--font-be-vietnam",
    display: "swap",
    preload: false,
});
