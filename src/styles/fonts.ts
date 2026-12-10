import { Inter, Lora } from "next/font/google";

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
