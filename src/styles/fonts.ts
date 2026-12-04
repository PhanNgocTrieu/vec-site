import { Inter } from "next/font/google";

/** Inter with the Vietnamese subset, so every diacritic renders in the same font. */
export const inter = Inter({
    subsets: ["latin", "vietnamese"],
    variable: "--font-inter",
    display: "swap",
});
