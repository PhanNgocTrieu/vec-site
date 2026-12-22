// Facts about the church shown on the public site (002 plan D1): one place to change them.
// Real, public information only; never fake data (that lives in fake-data/). While the site is
// "Coming soon" only the privacy page uses it; the real pages will read the church details kept
// in the admin area (Operation → Visit → church information).
import { z } from "zod";
import { PLACEHOLDER_EN } from "./placeholder.ts";

const placeholder = z.literal(PLACEHOLDER_EN);

export const churchSchema = z.object({
    /** The church's shared inbox, for questions about the privacy policy. */
    email: z.union([placeholder, z.email()]),
});

export type Church = z.infer<typeof churchSchema>;

export const church: Church = churchSchema.parse({
    // The church's shared inbox (2026-12-07).
    email: "visionenglishservice@gmail.com",
});
